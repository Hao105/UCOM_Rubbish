using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>One usage line of a submitted batch: one model, one Taipei usage date, one project, and either standard or long-prompt usage. Lengths match database/usage.sql.</summary>
public class TokenUsageRowRequest
{
    [Required(ErrorMessage = "UsageDate is required")]
    public DateOnly? UsageDate { get; set; }

    [Required(ErrorMessage = "Project is required"), StringLength(200, ErrorMessage = "Project must be at most {1} characters")]
    public string Project { get; set; } = "";

    [Required(ErrorMessage = "Model is required"), StringLength(100, ErrorMessage = "Model must be at most {1} characters")]
    public string Model { get; set; } = "";

    /// <summary>The client decides this for each message, from the size of its prompt. False when left out.</summary>
    public bool LongPrompt { get; set; }

    [Range(typeof(long), "0", "9223372036854775807", ErrorMessage = "InputTokens must not be negative")]
    public long InputTokens { get; set; }

    [Range(typeof(long), "0", "9223372036854775807", ErrorMessage = "CacheWrite5mTokens must not be negative")]
    public long CacheWrite5mTokens { get; set; }

    [Range(typeof(long), "0", "9223372036854775807", ErrorMessage = "CacheWrite1hTokens must not be negative")]
    public long CacheWrite1hTokens { get; set; }

    [Range(typeof(long), "0", "9223372036854775807", ErrorMessage = "CacheReadTokens must not be negative")]
    public long CacheReadTokens { get; set; }

    [Range(typeof(long), "0", "9223372036854775807", ErrorMessage = "OutputTokens must not be negative")]
    public long OutputTokens { get; set; }
}
