using CMS.API.Models;

namespace CMS.API.Tests;

/// <summary>Builds ModelPrice rows for the token usage tests. Any price not given is zero.</summary>
public static class TokenUsageTestPrices
{
    public static ModelPrice Price(string model, DateOnly effectiveFrom, decimal input = 0m, decimal cacheWrite5m = 0m,
        decimal cacheRead = 0m, decimal output = 0m, decimal cacheWrite1h = 0m, bool longPrompt = false) => new()
    {
        Model = model, EffectiveFrom = effectiveFrom, LongPrompt = longPrompt,
        InputUsdPerMTok = input, CacheWrite5mUsdPerMTok = cacheWrite5m, CacheWrite1hUsdPerMTok = cacheWrite1h,
        CacheReadUsdPerMTok = cacheRead, OutputUsdPerMTok = output,
    };
}
