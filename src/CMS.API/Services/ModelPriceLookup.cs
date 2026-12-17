using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Services;

/// <summary>
/// Finds the price row effective for a model on a date: the standard price with the latest EffectiveFrom on or before
/// that date. Long-prompt usage takes the long-prompt price with that same EffectiveFrom, if there is one.
/// </summary>
public class ModelPriceLookup(IModelPriceRepository prices)
{
    public async Task<ModelPriceLookupResult> FindAsync(string model, DateOnly usageDate, bool longPrompt)
    {
        var history = await prices.GetHistoryAsync(model);
        var standard = history.FirstOrDefault(p => !p.LongPrompt && p.EffectiveFrom <= usageDate);
        if (standard is null) return new ModelPriceNotFound(model);
        if (!longPrompt) return new ModelPriceFound(standard);

        var longPromptPrice = history.FirstOrDefault(p => p.LongPrompt && p.EffectiveFrom == standard.EffectiveFrom);
        return new ModelPriceFound(longPromptPrice ?? standard);
    }
}
