using System.Globalization;
using System.Security.Cryptography;
using SkiaSharp;

namespace FizyoBlu.Backend.Services;

public record OptimizedImageResult(
    byte[] Data,
    string ContentType,
    string OutputExtension,
    int Width,
    int Height,
    long OriginalSizeBytes,
    int OriginalWidth,
    int OriginalHeight,
    string Sha256Hash,
    bool WasReencoded
);

public interface IImageOptimizationService
{
    Task<OptimizedImageResult> OptimizeAsync(
        byte[] rawBytes,
        string fileName,
        string contentType,
        string? usageCategory = null,
        CancellationToken cancellationToken = default);
}

public class SkiaImageOptimizationService : IImageOptimizationService
{
    public const int MaxFileSizeBytes = 10 * 1024 * 1024; // 10 MB
    private const int MaxPixelDimension = 10_000;
    private const long MaxTotalPixels = 40_000_000L; // 40 MP

    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp"
    };

    private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/png", "image/webp"
    };

    private readonly record struct OptimizationProfile(
        int MaxDimension,
        int WebpQuality,
        int JpegQuality,
        bool PreferLossless);

    public Task<OptimizedImageResult> OptimizeAsync(
        byte[] rawBytes,
        string fileName,
        string contentType,
        string? usageCategory = null,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (rawBytes == null || rawBytes.Length == 0)
        {
            throw new ArgumentException("Yüklenecek görsel dosyası seçilmedi.");
        }

        if (rawBytes.Length > MaxFileSizeBytes)
        {
            throw new ArgumentException("Görsel boyutu en fazla 10MB olabilir.");
        }

        var ext = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext))
        {
            throw new ArgumentException("Yalnızca JPEG, PNG ve WebP formatında görseller yüklenebilir.");
        }

        var normalizedMime = (contentType ?? string.Empty).Split(';')[0].Trim().ToLowerInvariant();
        if (!AllowedMimeTypes.Contains(normalizedMime))
        {
            throw new ArgumentException("Geçersiz dosya içerik tipi. Yalnızca JPEG, PNG veya WebP görselleri kabul edilir.");
        }

        ValidateMagicBytesAndFormatConsistency(rawBytes, ext, normalizedMime);

        using var skData = SKData.CreateCopy(rawBytes);
        using var codec = SKCodec.Create(skData);
        if (codec == null)
        {
            throw new ArgumentException("Görsel dosyası bozuk veya okunamıyor.");
        }

        var encodedFormat = codec.EncodedFormat;
        if (!IsCodecFormatMatchingExtension(encodedFormat, ext))
        {
            throw new ArgumentException("Yüklenen dosyanın içeriği dosya uzantısı ile eşleşmiyor.");
        }

        var info = codec.Info;
        if (info.Width <= 0 || info.Height <= 0 ||
            info.Width > MaxPixelDimension || info.Height > MaxPixelDimension ||
            (long)info.Width * info.Height > MaxTotalPixels)
        {
            throw new ArgumentException($"Görsel piksel boyutları izin verilen sınırı aşıyor (en fazla {MaxPixelDimension}x{MaxPixelDimension} ve 40 MP).");
        }

        var decodeInfo = new SKImageInfo(
            info.Width,
            info.Height,
            SKColorType.Rgba8888,
            SKAlphaType.Unpremul,
            SKColorSpace.CreateSrgb());

        using var decodedBitmap = new SKBitmap(decodeInfo);
        var codecResult = codec.GetPixels(decodeInfo, decodedBitmap.GetPixels());
        if (codecResult != SKCodecResult.Success && codecResult != SKCodecResult.IncompleteInput)
        {
            throw new ArgumentException("Görsel verisi bozuk veya çözümlenemedi.");
        }

        // Strict integrity check: reject truncated/incomplete images as well
        if (codecResult != SKCodecResult.Success)
        {
            throw new ArgumentException("Görsel dosyası eksik veya bozuk.");
        }

        var origin = codec.EncodedOrigin;
        bool needsOrientFix = origin != SKEncodedOrigin.TopLeft && origin != SKEncodedOrigin.Default;

        SKBitmap? rotatedBitmap = null;
        SKBitmap orientedBitmap = decodedBitmap;
        if (needsOrientFix)
        {
            rotatedBitmap = ApplyExifOrientation(decodedBitmap, origin);
            orientedBitmap = rotatedBitmap;
        }

        try
        {
            cancellationToken.ThrowIfCancellationRequested();

            int originalWidth = orientedBitmap.Width;
            int originalHeight = orientedBitmap.Height;
            bool hasExtraMetadata = HasExtraMetadata(rawBytes, encodedFormat);
            var profile = ResolveProfile(usageCategory);

            int maxCurrentDim = Math.Max(originalWidth, originalHeight);
            bool needsResize = maxCurrentDim > profile.MaxDimension;

            SKBitmap? resizedBitmap = null;
            SKBitmap workingBitmap = orientedBitmap;

            if (needsResize)
            {
                double scale = (double)profile.MaxDimension / maxCurrentDim;
                int targetWidth = Math.Max(1, (int)Math.Round(originalWidth * scale));
                int targetHeight = Math.Max(1, (int)Math.Round(originalHeight * scale));

                var targetInfo = new SKImageInfo(
                    targetWidth,
                    targetHeight,
                    SKColorType.Rgba8888,
                    SKAlphaType.Unpremul,
                    SKColorSpace.CreateSrgb());

                var sampling = new SKSamplingOptions(SKCubicResampler.CatmullRom);
                resizedBitmap = orientedBitmap.Resize(targetInfo, sampling)
                    ?? throw new InvalidOperationException("Görsel yeniden boyutlandırılamadı.");
                workingBitmap = resizedBitmap;
            }

            try
            {
                bool hasTransparency = HasTransparency(workingBitmap);
                bool mustTransform = needsResize || needsOrientFix || hasExtraMetadata;

                byte[] finalBytes;
                string finalMime;
                string finalExt;
                bool wasReencoded;

                if (!mustTransform && encodedFormat == SKEncodedImageFormat.Webp)
                {
                    // Already clean WebP at acceptable dimensions -> keep verbatim without generation loss
                    finalBytes = rawBytes;
                    finalMime = "image/webp";
                    finalExt = ".webp";
                    wasReencoded = false;
                }
                else if (!mustTransform && encodedFormat == SKEncodedImageFormat.Png && hasTransparency && rawBytes.Length <= 150 * 1024)
                {
                    // Compact transparent graphic/logo already clean -> keep verbatim
                    finalBytes = rawBytes;
                    finalMime = "image/png";
                    finalExt = ".png";
                    wasReencoded = false;
                }
                else if (profile.PreferLossless || hasTransparency)
                {
                    var losslessWebp = EncodeWebp(workingBitmap, lossless: true, quality: 100);
                    var pngBytes = EncodeImage(workingBitmap, SKEncodedImageFormat.Png, 100);

                    bool chooseWebp = losslessWebp.Length <= pngBytes.Length;
                    byte[] bestCandidate = chooseWebp ? losslessWebp : pngBytes;

                    if (!mustTransform && bestCandidate.Length > rawBytes.Length * 0.90)
                    {
                        // Minimal gain (< 10%) and no transform needed -> keep original verbatim
                        finalBytes = rawBytes;
                        finalMime = normalizedMime;
                        finalExt = ext == ".jpeg" ? ".jpeg" : ext;
                        wasReencoded = false;
                    }
                    else
                    {
                        finalBytes = bestCandidate;
                        finalMime = chooseWebp ? "image/webp" : "image/png";
                        finalExt = chooseWebp ? ".webp" : ".png";
                        wasReencoded = true;
                    }
                }
                else
                {
                    // Opaque photography (JPEG, opaque PNG, lossy WebP)
                    var lossyWebp = EncodeWebp(workingBitmap, lossless: false, quality: profile.WebpQuality);

                    if (!mustTransform && encodedFormat == SKEncodedImageFormat.Jpeg)
                    {
                        // Avoid unnecessary re-encoding of already well-optimized JPEG unless WebP saves >= 15%
                        if (lossyWebp.Length <= rawBytes.Length * 0.85)
                        {
                            finalBytes = lossyWebp;
                            finalMime = "image/webp";
                            finalExt = ".webp";
                            wasReencoded = true;
                        }
                        else
                        {
                            finalBytes = rawBytes;
                            finalMime = "image/jpeg";
                            finalExt = ext == ".jpeg" ? ".jpeg" : ".jpg";
                            wasReencoded = false;
                        }
                    }
                    else if (mustTransform && encodedFormat == SKEncodedImageFormat.Jpeg)
                    {
                        var jpegBytes = EncodeImage(workingBitmap, SKEncodedImageFormat.Jpeg, profile.JpegQuality);
                        if (jpegBytes.Length < lossyWebp.Length)
                        {
                            finalBytes = jpegBytes;
                            finalMime = "image/jpeg";
                            finalExt = ".jpg";
                        }
                        else
                        {
                            finalBytes = lossyWebp;
                            finalMime = "image/webp";
                            finalExt = ".webp";
                        }
                        wasReencoded = true;
                    }
                    else
                    {
                        // Opaque PNG or WebP needing resize/metadata strip
                        if (!mustTransform && lossyWebp.Length >= rawBytes.Length)
                        {
                            finalBytes = rawBytes;
                            finalMime = normalizedMime;
                            finalExt = ext;
                            wasReencoded = false;
                        }
                        else
                        {
                            finalBytes = lossyWebp;
                            finalMime = "image/webp";
                            finalExt = ".webp";
                            wasReencoded = true;
                        }
                    }
                }

                var sha256 = Convert.ToHexStringLower(SHA256.HashData(finalBytes));

                return Task.FromResult(new OptimizedImageResult(
                    Data: finalBytes,
                    ContentType: finalMime,
                    OutputExtension: finalExt,
                    Width: workingBitmap.Width,
                    Height: workingBitmap.Height,
                    OriginalSizeBytes: rawBytes.LongLength,
                    OriginalWidth: originalWidth,
                    OriginalHeight: originalHeight,
                    Sha256Hash: sha256,
                    WasReencoded: wasReencoded));
            }
            finally
            {
                resizedBitmap?.Dispose();
            }
        }
        finally
        {
            rotatedBitmap?.Dispose();
        }
    }

    private static OptimizationProfile ResolveProfile(string? usageCategory)
    {
        var key = (usageCategory ?? string.Empty).Trim().ToLower(new CultureInfo("tr-TR"));

        if (key is "hero" or "banner" or "anasayfa")
            return new OptimizationProfile(MaxDimension: 2400, WebpQuality: 88, JpegQuality: 90, PreferLossless: false);

        if (key is "logo" or "icon" or "marka")
            return new OptimizationProfile(MaxDimension: 1024, WebpQuality: 100, JpegQuality: 92, PreferLossless: true);

        if (key is "ekip" or "team" or "profil")
            return new OptimizationProfile(MaxDimension: 1200, WebpQuality: 86, JpegQuality: 88, PreferLossless: false);

        // Stüdyo, Reformer, Galeri, Şubeler, Hakkımızda, Hizmetler, Blog, Genel
        return new OptimizationProfile(MaxDimension: 1920, WebpQuality: 86, JpegQuality: 88, PreferLossless: false);
    }

    private static void ValidateMagicBytesAndFormatConsistency(byte[] bytes, string ext, string mime)
    {
        if (bytes.Length < 12)
        {
            throw new ArgumentException("Geçersiz görsel dosyası.");
        }

        bool isJpeg = bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF;
        bool isPng = bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
                     bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A;
        bool isWebp = bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
                      bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50;

        bool valid = (ext, mime) switch
        {
            (".jpg" or ".jpeg", "image/jpeg") => isJpeg,
            (".png", "image/png") => isPng,
            (".webp", "image/webp") => isWebp,
            _ => false
        };

        if (!valid)
        {
            throw new ArgumentException("Yüklenen dosyanın içeriği geçerli bir JPEG, PNG veya WebP görseli ile eşleşmiyor.");
        }
    }

    private static bool IsCodecFormatMatchingExtension(SKEncodedImageFormat format, string ext) => ext switch
    {
        ".jpg" or ".jpeg" => format == SKEncodedImageFormat.Jpeg,
        ".png" => format == SKEncodedImageFormat.Png,
        ".webp" => format == SKEncodedImageFormat.Webp,
        _ => false
    };

    private static SKBitmap ApplyExifOrientation(SKBitmap source, SKEncodedOrigin origin)
    {
        bool swapDimensions = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;

        int targetW = swapDimensions ? source.Height : source.Width;
        int targetH = swapDimensions ? source.Width : source.Height;

        var targetInfo = new SKImageInfo(targetW, targetH, source.ColorType, source.AlphaType, source.ColorSpace);
        var result = new SKBitmap(targetInfo);

        using var canvas = new SKCanvas(result);
        canvas.Clear(SKColors.Transparent);

        switch (origin)
        {
            case SKEncodedOrigin.TopRight:
                canvas.Scale(-1, 1);
                canvas.Translate(-source.Width, 0);
                break;
            case SKEncodedOrigin.BottomRight:
                canvas.Translate(source.Width, source.Height);
                canvas.RotateDegrees(180);
                break;
            case SKEncodedOrigin.BottomLeft:
                canvas.Scale(1, -1);
                canvas.Translate(0, -source.Height);
                break;
            case SKEncodedOrigin.LeftTop:
                canvas.Translate(source.Height, 0);
                canvas.RotateDegrees(90);
                canvas.Scale(1, -1);
                canvas.Translate(0, -source.Height);
                break;
            case SKEncodedOrigin.RightTop:
                canvas.Translate(source.Height, 0);
                canvas.RotateDegrees(90);
                break;
            case SKEncodedOrigin.RightBottom:
                canvas.Translate(0, source.Width);
                canvas.RotateDegrees(270);
                canvas.Scale(1, -1);
                canvas.Translate(0, -source.Height);
                break;
            case SKEncodedOrigin.LeftBottom:
                canvas.Translate(0, source.Width);
                canvas.RotateDegrees(270);
                break;
        }

        using var skSourceImage = SKImage.FromBitmap(source);
        canvas.DrawImage(skSourceImage, 0, 0, SKSamplingOptions.Default);
        canvas.Flush();
        return result;
    }

    private static bool HasTransparency(SKBitmap bitmap)
    {
        if (bitmap.AlphaType == SKAlphaType.Opaque)
        {
            return false;
        }

        using var pixmap = bitmap.PeekPixels();
        if (pixmap == null) return false;

        var span = pixmap.GetPixelSpan();
        // Rgba8888: byte offset 3 is alpha
        for (int i = 3; i < span.Length; i += 4)
        {
            if (span[i] < 255)
            {
                return true;
            }
        }
        return false;
    }

    private static bool HasExtraMetadata(byte[] raw, SKEncodedImageFormat format)
    {
        try
        {
            if (format == SKEncodedImageFormat.Jpeg)
            {
                int pos = 2;
                while (pos + 3 < raw.Length)
                {
                    if (raw[pos] != 0xFF)
                    {
                        pos++;
                        continue;
                    }

                    byte marker = raw[pos + 1];
                    if (marker == 0xDA || marker == 0xD9) break; // SOS or EOI
                    if (marker == 0x00 || (marker >= 0xD0 && marker <= 0xD7))
                    {
                        pos += 2;
                        continue;
                    }

                    // APP1 (EXIF/XMP), APP2/APP12/APP13 (IPTC), COM (Comment)
                    if (marker is 0xE1 or 0xED or 0xFE)
                    {
                        return true;
                    }

                    int segmentLen = (raw[pos + 2] << 8) | raw[pos + 3];
                    if (segmentLen < 2) break;
                    pos += 2 + segmentLen;
                }
            }
            else if (format == SKEncodedImageFormat.Png)
            {
                int pos = 8;
                while (pos + 8 <= raw.Length)
                {
                    uint len = (uint)((raw[pos] << 24) | (raw[pos + 1] << 16) | (raw[pos + 2] << 8) | raw[pos + 3]);
                    string chunk = System.Text.Encoding.ASCII.GetString(raw, pos + 4, 4);
                    if (chunk is "eXIf" or "tEXt" or "zTXt" or "iTXt")
                    {
                        return true;
                    }
                    if (chunk == "IEND") break;
                    long next = pos + 12L + len;
                    if (next > raw.Length || next <= pos) break;
                    pos = (int)next;
                }
            }
            else if (format == SKEncodedImageFormat.Webp)
            {
                int pos = 12;
                while (pos + 8 <= raw.Length)
                {
                    string chunk = System.Text.Encoding.ASCII.GetString(raw, pos, 4);
                    if (chunk is "EXIF" or "XMP ")
                    {
                        return true;
                    }
                    uint len = (uint)(raw[pos + 4] | (raw[pos + 5] << 8) | (raw[pos + 6] << 16) | (raw[pos + 7] << 24));
                    long paddedLen = len + (len % 2);
                    long next = pos + 8L + paddedLen;
                    if (next > raw.Length || next <= pos) break;
                    pos = (int)next;
                }
            }
        }
        catch
        {
            // Ignore metadata inspection edge cases
        }

        return false;
    }

    private static byte[] EncodeWebp(SKBitmap bitmap, bool lossless, int quality)
    {
        using var pixmap = bitmap.PeekPixels()
            ?? throw new InvalidOperationException("Görsel piksel verisi okunamadı.");
        using var wStream = new SKDynamicMemoryWStream();
        var options = new SKWebpEncoderOptions(
            lossless ? SKWebpEncoderCompression.Lossless : SKWebpEncoderCompression.Lossy,
            quality);

        if (!pixmap.Encode(wStream, options))
        {
            throw new InvalidOperationException("Görsel WebP formatına dönüştürülemedi.");
        }

        using var encoded = wStream.DetachAsData();
        return encoded.ToArray();
    }

    private static byte[] EncodeImage(SKBitmap bitmap, SKEncodedImageFormat format, int quality)
    {
        using var image = SKImage.FromBitmap(bitmap);
        using var encoded = image.Encode(format, quality)
            ?? throw new InvalidOperationException($"Görsel {format} formatına dönüştürülemedi.");
        return encoded.ToArray();
    }
}
