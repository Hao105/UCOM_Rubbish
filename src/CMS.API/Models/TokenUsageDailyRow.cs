namespace CMS.API.Models;

/// <summary>TokenUsage: daily rollup, one row per user, date, project and model. Equals the sum of that key's session rows.</summary>
public class TokenUsageDailyRow : IRowAuditKey
{
    public string UserId { get; set; } = "";
    public DateOnly UsageDate { get; set; }
    public string Project { get; set; } = "";
    public string Model { get; set; } = "";
    public long TokensIn { get; set; }
    public long CacheWrite5mTokens { get; set; }
    public long CacheWrite1hTokens { get; set; }
    public long CacheReadTokens { get; set; }
    public long TokensOut { get; set; }
    public decimal CostUsd { get; set; }

    public string AuditKey() => $"{UserId}|{UsageDate:yyyy-MM-dd}|{Project}|{Model}";
}
