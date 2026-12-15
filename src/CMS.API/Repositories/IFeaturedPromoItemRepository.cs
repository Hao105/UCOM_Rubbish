using CMS.API.Models;

namespace CMS.API.Repositories;

/// <summary>Thrown when (ScheduleOn, TrainingCenter, Slot) is already taken (UNIQUE constraint).</summary>
public class DuplicateFeaturedSlotException(string message) : Exception(message);

public interface IFeaturedPromoItemRepository
{
    Task<IEnumerable<FeaturedPromoItem>> QueryAsync(FeaturedPromoItemQuery query);
    Task<FeaturedPromoItem?> GetByIdAsync(int pkid);
    /// <returns>The new IDENTITY pkid.</returns>
    /// <exception cref="DuplicateFeaturedSlotException">Slot already taken.</exception>
    Task<int> CreateAsync(FeaturedPromoItemRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    /// <exception cref="DuplicateFeaturedSlotException">Slot already taken.</exception>
    Task<bool> UpdateAsync(FeaturedPromoItemRequest request);
    Task<bool> DeleteAsync(int pkid);
    /// <summary>Exact PromoCode match in Promotion2.</summary>
    Task<PromotionLookup?> FindPromotionByCodeAsync(string promoCode);
}
