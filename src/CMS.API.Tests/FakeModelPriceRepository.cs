using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IModelPriceRepository for tests (no database).</summary>
public class FakeModelPriceRepository(params ModelPrice[] prices) : IModelPriceRepository
{
    private readonly List<ModelPrice> _prices = prices.ToList();

    public Task<IReadOnlyList<ModelPrice>> GetHistoryAsync(string model) =>
        Task.FromResult<IReadOnlyList<ModelPrice>>(
            _prices.Where(p => p.Model == model).OrderByDescending(p => p.EffectiveFrom).ThenBy(p => p.LongPrompt).ToList());
}
