namespace CMS.API.Models;

/// <summary>One usage line of a submitted batch: one model, one Taipei usage date, one project.</summary>
public class TokenUsageRowRequest
{
    public DateOnly UsageDate { get; set; }
    public string Project { get; set; } = "";
    public string Model { get; set; } = "";
    public long InputTokens { get; set; }
    public long CacheWriteTokens { get; set; }
    public long CacheReadTokens { get; set; }
    public long OutputTokens { get; set; }
}
