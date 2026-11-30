using System.ComponentModel.DataAnnotations;

namespace FizyoBlu.Backend.Entities;

public class StoredImage
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(255)]
    public string FileName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string ContentType { get; set; } = string.Empty;

    [Required]
    public byte[] Data { get; set; } = Array.Empty<byte>();

    public long SizeBytes { get; set; }

    public long OriginalSizeBytes { get; set; }

    public int Width { get; set; }

    public int Height { get; set; }

    public int OriginalWidth { get; set; }

    public int OriginalHeight { get; set; }

    [Required]
    [MaxLength(64)]
    public string Sha256Hash { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? UsageCategory { get; set; }

    public bool IsPublic { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
