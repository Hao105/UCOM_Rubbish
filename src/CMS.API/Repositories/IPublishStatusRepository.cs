using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IPublishStatusRepository
{
    Task<IEnumerable<PublishStatus>> GetAllAsync();
    Task<IEnumerable<PublishStatus>> QueryAsync(PublishStatusQuery query);
    Task<PublishStatus?> GetByIdAsync(int pkid);
    Task<bool> PkidExistsAsync(int pkid);
    Task CreateAsync(PublishStatusRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(PublishStatusRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> DeleteAsync(int pkid);
}
