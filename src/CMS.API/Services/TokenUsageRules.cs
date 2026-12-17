using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>Pure rules for token usage (no DB, no DI).</summary>
public static class TokenUsageRules
{
    /// <summary>
    /// First violation of a rule that needs the whole batch or the clock, or null when there is none. The message names
    /// the failing field. Single-field rules (required, length, non-negative) are DataAnnotations on the request DTOs.
    /// </summary>
    public static string? FirstViolation(TokenUsageSubmitRequest request, DateOnly taipeiToday)
    {
        var earliest = taipeiToday.AddDays(-30);
        var latest = taipeiToday.AddDays(1);
        // Compared as SQL Server's default collation compares the primary key: ignoring case and trailing spaces.
        var seen = new HashSet<(DateOnly, string, string, bool)>();
        for (var i = 0; i < request.Rows.Count; i++)
        {
            var row = request.Rows[i];
            if (row is null) return $"Rows[{i}] is required"; // a JSON null passes the DataAnnotations
            var usageDate = row.UsageDate!.Value;
            if (usageDate < earliest || usageDate > latest)
                return $"Rows[{i}].UsageDate {usageDate:yyyy-MM-dd} must be between {earliest:yyyy-MM-dd} and {latest:yyyy-MM-dd} (Taipei)";
            if (!seen.Add((usageDate, row.Project.Trim().ToUpperInvariant(), row.Model.Trim().ToUpperInvariant(), row.LongPrompt)))
                return $"Rows[{i}] is a duplicate: UsageDate, Project, Model and LongPrompt must be unique within Rows";
        }
        return null;
    }

    /// <summary>Taipei calendar date (fixed UTC+8) for an instant.</summary>
    public static DateOnly TaipeiDate(DateTimeOffset utcNow) =>
        DateOnly.FromDateTime(utcNow.ToOffset(TimeSpan.FromHours(8)).DateTime);

    /// <summary>Sum over the five token types of count x USD-per-million / 1,000,000, rounded to the stored scale (6).</summary>
    public static decimal CostUsd(TokenUsageRowRequest row, ModelPrice price)
    {
        var total =
            row.InputTokens * price.InputUsdPerMTok
            + row.CacheWrite5mTokens * price.CacheWrite5mUsdPerMTok
            + row.CacheWrite1hTokens * price.CacheWrite1hUsdPerMTok
            + row.CacheReadTokens * price.CacheReadUsdPerMTok
            + row.OutputTokens * price.OutputUsdPerMTok;
        return Math.Round(total / 1_000_000m, 6, MidpointRounding.AwayFromZero);
    }
}
