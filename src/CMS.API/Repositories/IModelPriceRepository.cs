using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IModelPriceRepository
{
    /// <summary>All price rows for the model, newest EffectiveFrom first, the standard price before the long-prompt one. Empty when the model is unknown.</summary>
    Task<IReadOnlyList<ModelPrice>> GetHistoryAsync(string model);
}
