using CMS.API.Models;

namespace CMS.API.Repositories;

public enum PublishStatusDeleteResult
{
    Deleted,
    NotFound,
    /// <summary>Referenced by Course or Promotion2 (FK violation).</summary>
    InUse,
}

public interface IPublishStatusRepository
{
    Task<IEnumerable<PublishStatus>> GetAllAsync();
    Task<IEnumerable<PublishStatus>> QueryAsync(PublishStatusQuery query);
    Task<PublishStatus?> GetByIdAsync(byte pkid);
    Task<bool> ExistsAsync(byte pkid);
    Task CreateAsync(PublishStatusRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(PublishStatusRequest request);
    Task<PublishStatusDeleteResult> DeleteAsync(byte pkid);
}
