using FizyoBlu.Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace FizyoBlu.Backend.Services;

public record MigratedLocalFileEntry(string OldUrl, string NewUrl, Guid StoredImageId, long OriginalSizeBytes, long OptimizedSizeBytes);

public record LocalImageMigrationReport(
    bool DryRun,
    int TotalLocalReferencesFound,
    int MigratedCount,
    int MissingCount,
    List<MigratedLocalFileEntry> Migrated,
    List<string> Missing
);

public interface ILocalImageMigrationService
{
    Task<LocalImageMigrationReport> MigrateLocalImagesAsync(bool dryRun = false, CancellationToken cancellationToken = default);
}

public class LocalImageMigrationService : ILocalImageMigrationService
{
    private readonly AppDbContext _context;
    private readonly IFileStorageService _storageService;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<LocalImageMigrationService> _logger;

    public LocalImageMigrationService(
        AppDbContext context,
        IFileStorageService storageService,
        IWebHostEnvironment env,
        ILogger<LocalImageMigrationService> logger)
    {
        _context = context;
        _storageService = storageService;
        _env = env;
        _logger = logger;
    }

    public async Task<LocalImageMigrationReport> MigrateLocalImagesAsync(bool dryRun = false, CancellationToken cancellationToken = default)
    {
        var localUrls = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void Collect(IEnumerable<string?> candidates)
        {
            foreach (var c in candidates)
            {
                if (!string.IsNullOrWhiteSpace(c) && c.Trim().StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase))
                {
                    localUrls.Add(c.Trim());
                }
            }
        }

        var mediaItems = await _context.Media.Where(m => m.Url.StartsWith("/uploads/")).ToListAsync(cancellationToken);
        Collect(mediaItems.Select(m => m.Url));

        var services = await _context.Services.Where(s => s.ImageUrl != null && s.ImageUrl.StartsWith("/uploads/")).ToListAsync(cancellationToken);
        Collect(services.Select(s => s.ImageUrl));

        var branches = await _context.Branches.Where(b => b.ImageUrl != null && b.ImageUrl.StartsWith("/uploads/")).ToListAsync(cancellationToken);
        Collect(branches.Select(b => b.ImageUrl));

        var teamMembers = await _context.TeamMembers.Where(t => t.ImageUrl != null && t.ImageUrl.StartsWith("/uploads/")).ToListAsync(cancellationToken);
        Collect(teamMembers.Select(t => t.ImageUrl));

        var blogPosts = await _context.BlogPosts.Where(p => p.CoverImageUrl != null && p.CoverImageUrl.StartsWith("/uploads/")).ToListAsync(cancellationToken);
        Collect(blogPosts.Select(p => p.CoverImageUrl));

        var siteSettings = await _context.SiteSettings.Where(s => s.Value.StartsWith("/uploads/")).ToListAsync(cancellationToken);
        Collect(siteSettings.Select(s => s.Value));

        var migrated = new List<MigratedLocalFileEntry>();
        var missing = new List<string>();
        var urlMap = new Dictionary<string, StoredFileResult>(StringComparer.OrdinalIgnoreCase);

        var webRoot = Path.GetFullPath(_env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot"));
        var uploadsRoot = Path.GetFullPath(Path.Combine(webRoot, "uploads"));

        await using var transaction = !dryRun
            ? await _context.Database.BeginTransactionAsync(cancellationToken)
            : null;

        foreach (var oldUrl in localUrls.OrderBy(u => u, StringComparer.OrdinalIgnoreCase))
        {
            var physicalPath = ResolveSafePhysicalPath(webRoot, uploadsRoot, oldUrl);
            if (physicalPath == null || !File.Exists(physicalPath))
            {
                _logger.LogWarning("Yerel görsel dosyası bulunamadı (referans korundu): {LocalUrl}", oldUrl);
                missing.Add(oldUrl);
                continue;
            }

            if (dryRun)
            {
                var info = new FileInfo(physicalPath);
                migrated.Add(new MigratedLocalFileEntry(oldUrl, "(dry-run)", Guid.Empty, info.Length, info.Length));
                continue;
            }

            if (!urlMap.TryGetValue(oldUrl, out var stored))
            {
                var bytes = await File.ReadAllBytesAsync(physicalPath, cancellationToken);
                var ext = Path.GetExtension(physicalPath).ToLowerInvariant();
                var mime = ext switch
                {
                    ".png" => "image/png",
                    ".webp" => "image/webp",
                    _ => "image/jpeg"
                };

                var matchedCategory = mediaItems.FirstOrDefault(m => m.Url.Equals(oldUrl, StringComparison.OrdinalIgnoreCase))?.Category;
                var originalName = mediaItems.FirstOrDefault(m => m.Url.Equals(oldUrl, StringComparison.OrdinalIgnoreCase))?.FileName
                    ?? Path.GetFileName(physicalPath);

                stored = await _storageService.SaveImageBytesAsync(
                    bytes,
                    originalName,
                    mime,
                    matchedCategory,
                    isPublic: true,
                    cancellationToken: cancellationToken);

                urlMap[oldUrl] = stored;
                migrated.Add(new MigratedLocalFileEntry(
                    oldUrl,
                    stored.Url,
                    stored.Id,
                    stored.OriginalSizeBytes,
                    stored.SizeBytes));
            }
        }

        if (!dryRun && urlMap.Count > 0)
        {
            foreach (var m in mediaItems)
            {
                if (urlMap.TryGetValue(m.Url, out var s))
                {
                    m.Url = s.Url;
                    m.ContentType = s.ContentType;
                    m.FileSizeBytes = s.SizeBytes;
                }
            }

            foreach (var svc in services)
            {
                if (svc.ImageUrl != null && urlMap.TryGetValue(svc.ImageUrl, out var s)) svc.ImageUrl = s.Url;
            }

            foreach (var b in branches)
            {
                if (b.ImageUrl != null && urlMap.TryGetValue(b.ImageUrl, out var s)) b.ImageUrl = s.Url;
            }

            foreach (var tm in teamMembers)
            {
                if (tm.ImageUrl != null && urlMap.TryGetValue(tm.ImageUrl, out var s)) tm.ImageUrl = s.Url;
            }

            foreach (var bp in blogPosts)
            {
                if (bp.CoverImageUrl != null && urlMap.TryGetValue(bp.CoverImageUrl, out var s)) bp.CoverImageUrl = s.Url;
            }

            foreach (var st in siteSettings)
            {
                if (urlMap.TryGetValue(st.Value, out var s)) st.Value = s.Url;
            }

            await _context.SaveChangesAsync(cancellationToken);
        }

        if (transaction != null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        return new LocalImageMigrationReport(
            DryRun: dryRun,
            TotalLocalReferencesFound: localUrls.Count,
            MigratedCount: migrated.Count,
            MissingCount: missing.Count,
            Migrated: migrated,
            Missing: missing);
    }

    private static string? ResolveSafePhysicalPath(string webRoot, string uploadsRoot, string relativeUrl)
    {
        var cleanRel = relativeUrl.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        var combined = Path.GetFullPath(Path.Combine(webRoot, cleanRel));
        if (!combined.StartsWith(uploadsRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }
        return combined;
    }
}
