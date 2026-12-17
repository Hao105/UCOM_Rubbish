using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>Pure rules for token usage (no DB, no DI).</summary>
public static class TokenUsageRules
{
    /// <summary>
    /// First batch-level violation, or null when the batch is valid. The message names the failing field.
    /// </summary>
    public static string? FirstViolation(TokenUsageSubmitRequest request, DateOnly taipeiToday)
    {
        var earliest = taipeiToday.AddDays(-30);
        var latest = taipeiToday.AddDays(1);
        if (string.IsNullOrWhiteSpace(request.SessionId)) return "SessionId is required";
        if (request.Rows.Count == 0) return "Rows must contain at least one row";
        for (var i = 0; i < request.Rows.Count; i++)
        {
            var row = request.Rows[i];
            if (row.InputTokens < 0) return $"Rows[{i}].InputTokens must not be negative";
            if (row.CacheWriteTokens < 0) return $"Rows[{i}].CacheWriteTokens must not be negative";
            if (row.CacheReadTokens < 0) return $"Rows[{i}].CacheReadTokens must not be negative";
            if (row.OutputTokens < 0) return $"Rows[{i}].OutputTokens must not be negative";
            if (row.UsageDate < earliest || row.UsageDate > latest)
                return $"Rows[{i}].UsageDate {row.UsageDate:yyyy-MM-dd} must be between {earliest:yyyy-MM-dd} and {latest:yyyy-MM-dd} (Taipei)";
        }
        return null;
    }

    /// <summary>Taipei calendar date (fixed UTC+8) for an instant.</summary>
    public static DateOnly TaipeiDate(DateTimeOffset utcNow) =>
        DateOnly.FromDateTime(utcNow.ToOffset(TimeSpan.FromHours(8)).DateTime);

    /// <summary>Sum over the four token types of count x USD-per-million / 1,000,000, rounded to the stored scale (6).</summary>
    public static decimal CostUsd(TokenUsageRowRequest row, ModelPrice price)
    {
        var total =
            row.InputTokens * price.InputUsdPerMTok
            + row.CacheWriteTokens * price.CacheWriteUsdPerMTok
            + row.CacheReadTokens * price.CacheReadUsdPerMTok
            + row.OutputTokens * price.OutputUsdPerMTok;
        return Math.Round(total / 1_000_000m, 6, MidpointRounding.AwayFromZero);
    }
}
