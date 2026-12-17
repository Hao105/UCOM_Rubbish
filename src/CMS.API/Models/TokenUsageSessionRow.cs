namespace CMS.API.Models;

/// <summary>TokenUsageSession: one priced usage line contributed by one session (one row per user, session, date, project, model, long prompt).</summary>
public class TokenUsageSessionRow : IRowAuditKey
{
    public string SessionId { get; set; } = "";
    public string UserId { get; set; } = "";
    public DateOnly UsageDate { get; set; }
    public string Project { get; set; } = "";
    public string Model { get; set; } = "";
    public bool LongPrompt { get; set; }
    public long InputTokens { get; set; }
    public long CacheWrite5mTokens { get; set; }
    public long CacheWrite1hTokens { get; set; }
    public long CacheReadTokens { get; set; }
    public long OutputTokens { get; set; }
    public decimal CostUsd { get; set; }

    public string AuditKey() => $"{UserId}|{SessionId}|{UsageDate:yyyy-MM-dd}|{Project}|{Model}|{(LongPrompt ? 1 : 0)}";
}
