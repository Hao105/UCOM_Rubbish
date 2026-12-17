using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Services;

/// <summary>Finds the price row effective for a model on a date: the latest EffectiveFrom on or before that date.</summary>
public class ModelPriceLookup(IModelPriceRepository prices)
{
    public async Task<ModelPriceLookupResult> FindAsync(string model, DateOnly usageDate)
    {
        var history = await prices.GetHistoryAsync(model);
        var effective = history.FirstOrDefault(p => p.EffectiveFrom <= usageDate);
        return effective is null
            ? new ModelPriceNotFound(model)
            : new ModelPriceFound(effective);
    }
}
