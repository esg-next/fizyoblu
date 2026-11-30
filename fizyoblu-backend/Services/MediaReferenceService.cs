using System.Text.RegularExpressions;
using FizyoBlu.Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace FizyoBlu.Backend.Services;

public interface IMediaReferenceService
{
    Task<List<string>> FindActiveReferencesAsync(
        string imageUrl,
        int? excludeMediaItemId = null,
        CancellationToken cancellationToken = default);

    Task<HashSet<string>> GetAllReferencedUrlsAsync(CancellationToken cancellationToken = default);
}

public partial class MediaReferenceService : IMediaReferenceService
{
    private readonly AppDbContext _context;

    [GeneratedRegex(@"/api/media/files/[0-9a-fA-F-]+", RegexOptions.Compiled)]
    private static partial Regex StoredImagePathRegex();

    public MediaReferenceService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<string>> FindActiveReferencesAsync(
        string imageUrl,
        int? excludeMediaItemId = null,
        CancellationToken cancellationToken = default)
    {
        var refs = new List<string>();
        if (string.IsNullOrWhiteSpace(imageUrl)) return refs;

        var target = imageUrl.Trim();

        var serviceTitles = await _context.Services
            .AsNoTracking()
            .Where(s => s.ImageUrl == target)
            .Select(s => s.Title)
            .ToListAsync(cancellationToken);
        refs.AddRange(serviceTitles.Select(t => $"Hizmet: {t}"));

        var branchNames = await _context.Branches
            .AsNoTracking()
            .Where(b => b.ImageUrl == target)
            .Select(b => b.Name)
            .ToListAsync(cancellationToken);
        refs.AddRange(branchNames.Select(n => $"Şube: {n}"));

        var teamNames = await _context.TeamMembers
            .AsNoTracking()
            .Where(t => t.ImageUrl == target)
            .Select(t => t.FullName)
            .ToListAsync(cancellationToken);
        refs.AddRange(teamNames.Select(n => $"Ekip Üyesi: {n}"));

        var blogCovers = await _context.BlogPosts
            .AsNoTracking()
            .Where(b => b.CoverImageUrl == target)
            .Select(b => b.Title)
            .ToListAsync(cancellationToken);
        refs.AddRange(blogCovers.Select(t => $"Blog Kapağı: {t}"));

        var blogContents = await _context.BlogPosts
            .AsNoTracking()
            .Where(b => b.CoverImageUrl != target && b.Content.Contains(target))
            .Select(b => b.Title)
            .ToListAsync(cancellationToken);
        refs.AddRange(blogContents.Select(t => $"Blog İçeriği: {t}"));

        var settingKeys = await _context.SiteSettings
            .AsNoTracking()
            .Where(s => s.Value == target)
            .Select(s => s.Key)
            .ToListAsync(cancellationToken);
        refs.AddRange(settingKeys.Select(k => $"Site Ayarı: {k}"));

        var otherMedia = await _context.Media
            .AsNoTracking()
            .Where(m => m.Url == target && (!excludeMediaItemId.HasValue || m.Id != excludeMediaItemId.Value))
            .Select(m => m.Title ?? m.FileName)
            .ToListAsync(cancellationToken);
        refs.AddRange(otherMedia.Select(m => $"Medya Kaydı: {m}"));

        return refs;
    }

    public async Task<HashSet<string>> GetAllReferencedUrlsAsync(CancellationToken cancellationToken = default)
    {
        var urls = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void AddRangeClean(IEnumerable<string?> values)
        {
            foreach (var v in values)
            {
                if (!string.IsNullOrWhiteSpace(v)) urls.Add(v.Trim());
            }
        }

        AddRangeClean(await _context.Services.AsNoTracking().Select(s => s.ImageUrl).ToListAsync(cancellationToken));
        AddRangeClean(await _context.Branches.AsNoTracking().Select(b => b.ImageUrl).ToListAsync(cancellationToken));
        AddRangeClean(await _context.TeamMembers.AsNoTracking().Select(t => t.ImageUrl).ToListAsync(cancellationToken));
        AddRangeClean(await _context.BlogPosts.AsNoTracking().Select(b => b.CoverImageUrl).ToListAsync(cancellationToken));
        AddRangeClean(await _context.SiteSettings.AsNoTracking().Select(s => s.Value).ToListAsync(cancellationToken));
        AddRangeClean(await _context.Media.AsNoTracking().Where(m => m.ShowInGallery).Select(m => m.Url).ToListAsync(cancellationToken));

        var contents = await _context.BlogPosts
            .AsNoTracking()
            .Where(b => b.Content.Contains("/api/media/files/"))
            .Select(b => b.Content)
            .ToListAsync(cancellationToken);

        foreach (var html in contents)
        {
            foreach (Match match in StoredImagePathRegex().Matches(html))
            {
                urls.Add(match.Value);
            }
        }

        return urls;
    }
}
