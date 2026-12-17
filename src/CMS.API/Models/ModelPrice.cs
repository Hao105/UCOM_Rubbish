namespace CMS.API.Models;

/// <summary>One row of the append-only model price history (USD per million tokens) effective from a date.</summary>
public class ModelPrice
{
    public string Model { get; set; } = "";
    public DateOnly EffectiveFrom { get; set; }

    /// <summary>True for the price of long-prompt usage, which replaces the standard price with the same EffectiveFrom.</summary>
    public bool LongPrompt { get; set; }

    public decimal InputUsdPerMTok { get; set; }
    public decimal CacheWrite5mUsdPerMTok { get; set; }
    public decimal CacheWrite1hUsdPerMTok { get; set; }
    public decimal CacheReadUsdPerMTok { get; set; }
    public decimal OutputUsdPerMTok { get; set; }
}
