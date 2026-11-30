using FizyoBlu.Backend.Data;
using FizyoBlu.Backend.DTOs;
using FizyoBlu.Backend.Entities;
using FizyoBlu.Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FizyoBlu.Backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MediaController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly IFileStorageService _fileStorageService;
    private readonly IMediaReferenceService _mediaReferenceService;
    private readonly ILocalImageMigrationService _localMigrationService;

    public MediaController(
        AppDbContext context,
        IFileStorageService fileStorageService,
        IMediaReferenceService mediaReferenceService,
        ILocalImageMigrationService localMigrationService)
    {
        _context = context;
        _fileStorageService = fileStorageService;
        _mediaReferenceService = mediaReferenceService;
        _localMigrationService = localMigrationService;
    }

    private static MediaItemDto ToDto(MediaItem m) => new(
        m.Id, m.FileName, m.Url, m.Title, m.Category, m.ContentType,
        m.FileSizeBytes, m.Order, m.ShowInGallery, m.CreatedAt);

    // Public: Gallery images (metadata only; never returns binary or Base64)
    [AllowAnonymous]
    [HttpGet("gallery")]
    public async Task<IActionResult> GetGallery([FromQuery] string? category = null)
    {
        var query = _context.Media.AsNoTracking().Where(m => m.ShowInGallery);
        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(m => m.Category == category);
        }

        var list = await query
            .OrderBy(m => m.Order)
            .ThenByDescending(m => m.CreatedAt)
            .Select(m => new MediaItemDto(
                m.Id, m.FileName, m.Url, m.Title, m.Category, m.ContentType,
                m.FileSizeBytes, m.Order, m.ShowInGallery, m.CreatedAt
            ))
            .ToListAsync();

        return Ok(new { success = true, data = list });
    }

    // Public: Serve public images stored in PostgreSQL BYTEA with ETag, Last-Modified & 304 support
    [AllowAnonymous]
    [HttpGet("files/{id:guid}")]
    [HttpHead("files/{id:guid}")]
    public async Task<IActionResult> GetFile(Guid id, CancellationToken cancellationToken)
    {
        var metadata = await _fileStorageService.GetImageMetadataAsync(id, cancellationToken);
        if (metadata == null || !metadata.IsPublic)
        {
            return NotFound();
        }

        var etagValue = $"\"{metadata.ETag}\"";
        var createdUtc = DateTime.SpecifyKind(metadata.CreatedAt, DateTimeKind.Utc);
        var lastModified = new DateTimeOffset(createdUtc.AddTicks(-(createdUtc.Ticks % TimeSpan.TicksPerSecond)), TimeSpan.Zero);

        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        Response.Headers.ETag = etagValue;
        Response.Headers.LastModified = lastModified.ToString("R");
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        Response.Headers.ContentDisposition = "inline";

        // Resolve conditional requests purely from metadata without loading BYTEA payload
        var ifNoneMatch = Request.Headers.IfNoneMatch;
        if (ifNoneMatch.Count > 0)
        {
            foreach (var rawTag in ifNoneMatch)
            {
                if (string.IsNullOrWhiteSpace(rawTag)) continue;
                foreach (var candidate in rawTag.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                {
                    var normalized = candidate.StartsWith("W/", StringComparison.OrdinalIgnoreCase)
                        ? candidate[2..].Trim()
                        : candidate;

                    if (normalized == "*" || string.Equals(normalized, etagValue, StringComparison.Ordinal))
                    {
                        return StatusCode(StatusCodes.Status304NotModified);
                    }
                }
            }
        }
        else if (Request.Headers.TryGetValue("If-Modified-Since", out var imsHeader) &&
                 DateTimeOffset.TryParse(imsHeader.ToString(), out var ifModifiedSince) &&
                 ifModifiedSince >= lastModified)
        {
            return StatusCode(StatusCodes.Status304NotModified);
        }

        if (HttpMethods.IsHead(Request.Method))
        {
            Response.ContentType = metadata.ContentType;
            Response.ContentLength = metadata.SizeBytes;
            return Ok();
        }

        var data = await _fileStorageService.GetImageDataAsync(id, cancellationToken);
        if (data == null)
        {
            return NotFound();
        }

        return File(data, metadata.ContentType);
    }

    // Admin: List all media
    [Authorize(Roles = "Admin")]
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var list = await _context.Media
            .AsNoTracking()
            .OrderBy(m => m.Order)
            .ThenByDescending(m => m.CreatedAt)
            .Select(m => new MediaItemDto(
                m.Id, m.FileName, m.Url, m.Title, m.Category, m.ContentType,
                m.FileSizeBytes, m.Order, m.ShowInGallery, m.CreatedAt
            ))
            .ToListAsync();

        return Ok(new { success = true, data = list });
    }

    // Admin: Upload single image file (optimized & persisted into PostgreSQL BYTEA)
    [Authorize(Roles = "Admin")]
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> Upload(
        [FromForm] IFormFile file,
        [FromForm] string? title = null,
        [FromForm] string? category = null,
        [FromForm] bool showInGallery = true,
        CancellationToken cancellationToken = default)
    {
        var stored = await _fileStorageService.SaveImageAsync(
            file,
            usageCategory: category,
            isPublic: true,
            cancellationToken: cancellationToken);

        var originalTitle = string.IsNullOrWhiteSpace(title)
            ? Path.GetFileNameWithoutExtension(file.FileName)
            : title.Trim();

        var mediaItem = new MediaItem
        {
            FileName = stored.FileName,
            Url = stored.Url,
            Title = originalTitle,
            Category = string.IsNullOrWhiteSpace(category) ? "Genel" : category.Trim(),
            ContentType = stored.ContentType,
            FileSizeBytes = stored.SizeBytes,
            ShowInGallery = showInGallery,
            Order = 0,
            CreatedAt = DateTime.UtcNow
        };

        _context.Media.Add(mediaItem);
        await _context.SaveChangesAsync(cancellationToken);

        return Ok(new
        {
            success = true,
            message = "Görsel optimize edilerek veritabanına yüklendi.",
            data = ToDto(mediaItem),
            optimization = new
            {
                originalSizeBytes = stored.OriginalSizeBytes,
                optimizedSizeBytes = stored.SizeBytes,
                originalWidth = stored.OriginalWidth,
                originalHeight = stored.OriginalHeight,
                width = stored.Width,
                height = stored.Height,
                contentType = stored.ContentType,
                wasReencoded = stored.WasReencoded
            }
        });
    }

    // Admin: Add media from external URL
    [Authorize(Roles = "Admin")]
    [HttpPost("from-url")]
    public async Task<IActionResult> CreateFromUrl([FromBody] CreateMediaFromUrlRequest request)
    {
        var cleanUrl = request.Url?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanUrl) ||
            (!cleanUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
             !cleanUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
             !cleanUrl.StartsWith("/")))
        {
            return BadRequest(new { success = false, message = "Geçerli bir görsel URL'si giriniz (https://... veya /...)." });
        }

        var fileName = "external-image";
        if (Uri.TryCreate(cleanUrl, UriKind.Absolute, out var uri))
        {
            var seg = Path.GetFileName(uri.AbsolutePath);
            if (!string.IsNullOrWhiteSpace(seg)) fileName = seg;
        }
        else if (cleanUrl.StartsWith("/"))
        {
            var seg = Path.GetFileName(cleanUrl);
            if (!string.IsNullOrWhiteSpace(seg)) fileName = seg;
        }

        var mediaItem = new MediaItem
        {
            FileName = fileName,
            Url = cleanUrl,
            Title = string.IsNullOrWhiteSpace(request.Title) ? Path.GetFileNameWithoutExtension(fileName) : request.Title.Trim(),
            Category = string.IsNullOrWhiteSpace(request.Category) ? "Genel" : request.Category.Trim(),
            ContentType = "image/external",
            FileSizeBytes = 0,
            ShowInGallery = request.ShowInGallery,
            Order = 0,
            CreatedAt = DateTime.UtcNow
        };

        _context.Media.Add(mediaItem);
        await _context.SaveChangesAsync();

        return Ok(new { success = true, message = "Görsel URL ile eklendi.", data = ToDto(mediaItem) });
    }

    // Admin: Update media metadata
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateMediaItemRequest request)
    {
        var item = await _context.Media.FindAsync(id);
        if (item == null)
        {
            return NotFound(new { success = false, message = "Medya kaydı bulunamadı." });
        }

        if (!string.IsNullOrWhiteSpace(request.Url))
        {
            var cleanUrl = request.Url.Trim();
            if (!cleanUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !cleanUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                !cleanUrl.StartsWith("/"))
            {
                return BadRequest(new { success = false, message = "Geçerli bir görsel URL'si giriniz (https://... veya /...)." });
            }
            item.Url = cleanUrl;
        }

        item.Title = request.Title?.Trim();
        item.Category = request.Category?.Trim();
        item.Order = request.Order;
        item.ShowInGallery = request.ShowInGallery;

        await _context.SaveChangesAsync();

        return Ok(new { success = true, message = "Medya bilgisi güncellendi.", data = ToDto(item) });
    }

    // Admin: Delete media (protected against deleting images actively referenced by content)
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var item = await _context.Media.FindAsync(new object[] { id }, cancellationToken);
        if (item == null)
        {
            return NotFound(new { success = false, message = "Medya kaydı bulunamadı." });
        }

        var references = await _mediaReferenceService.FindActiveReferencesAsync(item.Url, excludeMediaItemId: id, cancellationToken);
        if (references.Count > 0)
        {
            return Conflict(new
            {
                success = false,
                message = $"Bu görsel aktif içeriklerde kullanıldığı için silinemez: {string.Join(", ", references)}.",
                references
            });
        }

        var urlToDelete = item.Url;
        _context.Media.Remove(item);
        await _context.SaveChangesAsync(cancellationToken);

        // Delete backing PostgreSQL StoredImage if applicable (never touches local filesystem)
        if (StoredImageUrlHelper.TryExtractStoredImageId(urlToDelete, out _))
        {
            await _fileStorageService.DeleteFileAsync(urlToDelete, cancellationToken);
        }

        return Ok(new { success = true, message = "Medya silindi." });
    }

    // Admin: List unused / abandoned uploads older than cutoff (never includes active content or gallery items)
    [Authorize(Roles = "Admin")]
    [HttpGet("unused")]
    public async Task<IActionResult> GetUnused([FromQuery] int olderThanHours = 24, CancellationToken cancellationToken = default)
    {
        if (olderThanHours < 0)
        {
            return BadRequest(new { success = false, message = "olderThanHours 0 veya daha büyük olmalıdır." });
        }

        var cutoff = DateTime.UtcNow.AddHours(-olderThanHours);
        var referencedUrls = await _mediaReferenceService.GetAllReferencedUrlsAsync(cancellationToken);

        var candidates = await _context.StoredImages
            .AsNoTracking()
            .Where(s => s.CreatedAt <= cutoff)
            .Select(s => new { s.Id, s.FileName, s.ContentType, s.SizeBytes, s.UsageCategory, s.CreatedAt })
            .ToListAsync(cancellationToken);

        var unused = candidates
            .Where(s => !referencedUrls.Contains(StoredImageUrlHelper.BuildRelativeUrl(s.Id)))
            .Select(s => new
            {
                s.Id,
                url = StoredImageUrlHelper.BuildRelativeUrl(s.Id),
                s.FileName,
                s.ContentType,
                s.SizeBytes,
                s.UsageCategory,
                s.CreatedAt
            })
            .ToList();

        return Ok(new { success = true, count = unused.Count, data = unused });
    }

    // Admin: Safely clean up unreferenced, non-gallery abandoned uploads older than cutoff
    [Authorize(Roles = "Admin")]
    [HttpPost("cleanup-unused")]
    public async Task<IActionResult> CleanupUnused([FromQuery] int olderThanHours = 24, CancellationToken cancellationToken = default)
    {
        if (olderThanHours < 0)
        {
            return BadRequest(new { success = false, message = "olderThanHours 0 veya daha büyük olmalıdır." });
        }

        var cutoff = DateTime.UtcNow.AddHours(-olderThanHours);
        var referencedUrls = await _mediaReferenceService.GetAllReferencedUrlsAsync(cancellationToken);

        var candidates = await _context.StoredImages
            .AsNoTracking()
            .Where(s => s.CreatedAt <= cutoff)
            .Select(s => new { s.Id, s.SizeBytes })
            .ToListAsync(cancellationToken);

        var unusedIds = new List<Guid>();
        var unusedUrls = new List<string>();
        long freedBytes = 0;

        foreach (var c in candidates)
        {
            var url = StoredImageUrlHelper.BuildRelativeUrl(c.Id);
            if (!referencedUrls.Contains(url))
            {
                unusedIds.Add(c.Id);
                unusedUrls.Add(url);
                freedBytes += c.SizeBytes;
            }
        }

        if (unusedIds.Count > 0)
        {
            await _context.Media
                .Where(m => !m.ShowInGallery && unusedUrls.Contains(m.Url))
                .ExecuteDeleteAsync(cancellationToken);

            await _context.StoredImages
                .Where(s => unusedIds.Contains(s.Id))
                .ExecuteDeleteAsync(cancellationToken);
        }

        return Ok(new
        {
            success = true,
            message = unusedIds.Count > 0
                ? $"{unusedIds.Count} kullanılmayan yükleme temizlendi."
                : "Temizlenecek kullanılmayan görsel bulunamadı.",
            deletedCount = unusedIds.Count,
            freedBytes
        });
    }

    // Admin: Audit or migrate accessible local /uploads files into PostgreSQL
    [Authorize(Roles = "Admin")]
    [HttpPost("migrate-local")]
    public async Task<IActionResult> MigrateLocal([FromQuery] bool dryRun = false, CancellationToken cancellationToken = default)
    {
        var report = await _localMigrationService.MigrateLocalImagesAsync(dryRun, cancellationToken);
        return Ok(new { success = true, data = report });
    }
}
