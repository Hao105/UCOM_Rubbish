using CMS.API.Models;

namespace CMS.API.Services;

/// <summary>Pure pricing rule for token usage (no DB, no DI).</summary>
public static class TokenUsageRules
{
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
