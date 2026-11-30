using FizyoBlu.Backend.Data;
using FizyoBlu.Backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace FizyoBlu.Backend.Services;

public record StoredFileResult(
    Guid Id,
    string Url,
    string FileName,
    long SizeBytes,
    long OriginalSizeBytes,
    int Width,
    int Height,
    int OriginalWidth,
    int OriginalHeight,
    string ContentType,
    bool WasReencoded
);

public record StoredFileMetadata(
    Guid Id,
    string FileName,
    string ContentType,
    long SizeBytes,
    string ETag,
    DateTime CreatedAt,
    bool IsPublic
);

public interface IFileStorageService
{
    Task<StoredFileResult> SaveImageAsync(
        IFormFile file,
        string? usageCategory = null,
        bool isPublic = true,
        CancellationToken cancellationToken = default);

    Task<StoredFileResult> SaveImageBytesAsync(
        byte[] bytes,
        string fileName,
        string contentType,
        string? usageCategory = null,
        bool isPublic = true,
        CancellationToken cancellationToken = default);

    Task<StoredFileMetadata?> GetImageMetadataAsync(Guid id, CancellationToken cancellationToken = default);

    Task<byte[]?> GetImageDataAsync(Guid id, CancellationToken cancellationToken = default);

    Task<bool> DeleteFileAsync(string relativeUrl, CancellationToken cancellationToken = default);
}

public static class StoredImageUrlHelper
{
    private const string Prefix = "/api/media/files/";

    public static string BuildRelativeUrl(Guid id) => $"{Prefix}{id:D}";

    public static bool TryExtractStoredImageId(string? url, out Guid id)
    {
        id = Guid.Empty;
        if (string.IsNullOrWhiteSpace(url)) return false;

        var path = url.Trim();
        if (Uri.TryCreate(path, UriKind.Absolute, out var absolute))
        {
            path = absolute.AbsolutePath;
        }

        int qIdx = path.IndexOf('?');
        if (qIdx >= 0) path = path[..qIdx];

        int idx = path.IndexOf(Prefix, StringComparison.OrdinalIgnoreCase);
        if (idx < 0) return false;

        var guidSpan = path.AsSpan(idx + Prefix.Length).Trim('/');
        return Guid.TryParse(guidSpan, out id);
    }
}

public class PostgresFileStorageService : IFileStorageService
{
    private readonly AppDbContext _context;
    private readonly IImageOptimizationService _optimizer;

    public PostgresFileStorageService(AppDbContext context, IImageOptimizationService optimizer)
    {
        _context = context;
        _optimizer = optimizer;
    }

    public async Task<StoredFileResult> SaveImageAsync(
        IFormFile file,
        string? usageCategory = null,
        bool isPublic = true,
        CancellationToken cancellationToken = default)
    {
        if (file == null || file.Length == 0)
        {
            throw new ArgumentException("Yüklenecek görsel dosyası seçilmedi.");
        }

        if (file.Length > SkiaImageOptimizationService.MaxFileSizeBytes)
        {
            throw new ArgumentException("Görsel boyutu en fazla 10MB olabilir.");
        }

        await using var ms = new MemoryStream((int)Math.Min(file.Length, SkiaImageOptimizationService.MaxFileSizeBytes));
        await file.CopyToAsync(ms, cancellationToken);
        var rawBytes = ms.ToArray();

        return await SaveImageBytesAsync(
            rawBytes,
            file.FileName,
            file.ContentType,
            usageCategory,
            isPublic,
            cancellationToken);
    }

    public async Task<StoredFileResult> SaveImageBytesAsync(
        byte[] bytes,
        string fileName,
        string contentType,
        string? usageCategory = null,
        bool isPublic = true,
        CancellationToken cancellationToken = default)
    {
        var optimized = await _optimizer.OptimizeAsync(bytes, fileName, contentType, usageCategory, cancellationToken);

        var safeBaseName = Path.GetFileNameWithoutExtension(string.IsNullOrWhiteSpace(fileName) ? "image" : fileName);
        if (string.IsNullOrWhiteSpace(safeBaseName)) safeBaseName = "image";
        var outputFileName = $"{safeBaseName}{optimized.OutputExtension}";

        var entity = new StoredImage
        {
            Id = Guid.NewGuid(),
            FileName = outputFileName.Length > 255 ? outputFileName[..255] : outputFileName,
            ContentType = optimized.ContentType,
            Data = optimized.Data,
            SizeBytes = optimized.Data.LongLength,
            OriginalSizeBytes = optimized.OriginalSizeBytes,
            Width = optimized.Width,
            Height = optimized.Height,
            OriginalWidth = optimized.OriginalWidth,
            OriginalHeight = optimized.OriginalHeight,
            Sha256Hash = optimized.Sha256Hash,
            UsageCategory = usageCategory?.Trim(),
            IsPublic = isPublic,
            CreatedAt = DateTime.UtcNow
        };

        _context.StoredImages.Add(entity);
        await _context.SaveChangesAsync(cancellationToken);

        return new StoredFileResult(
            Id: entity.Id,
            Url: StoredImageUrlHelper.BuildRelativeUrl(entity.Id),
            FileName: entity.FileName,
            SizeBytes: entity.SizeBytes,
            OriginalSizeBytes: entity.OriginalSizeBytes,
            Width: entity.Width,
            Height: entity.Height,
            OriginalWidth: entity.OriginalWidth,
            OriginalHeight: entity.OriginalHeight,
            ContentType: entity.ContentType,
            WasReencoded: optimized.WasReencoded);
    }

    public async Task<StoredFileMetadata?> GetImageMetadataAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _context.StoredImages
            .AsNoTracking()
            .Where(x => x.Id == id && x.IsPublic)
            .Select(x => new StoredFileMetadata(
                x.Id,
                x.FileName,
                x.ContentType,
                x.SizeBytes,
                x.Sha256Hash,
                x.CreatedAt,
                x.IsPublic))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<byte[]?> GetImageDataAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _context.StoredImages
            .AsNoTracking()
            .Where(x => x.Id == id && x.IsPublic)
            .Select(x => x.Data)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> DeleteFileAsync(string relativeUrl, CancellationToken cancellationToken = default)
    {
        if (!StoredImageUrlHelper.TryExtractStoredImageId(relativeUrl, out var id))
        {
            return false;
        }

        int deleted = await _context.StoredImages
            .Where(x => x.Id == id)
            .ExecuteDeleteAsync(cancellationToken);

        return deleted > 0;
    }
}
