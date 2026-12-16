using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IPartnerRepository
{
    Task<IEnumerable<Partner>> GetAllAsync();
    Task<IEnumerable<Partner>> QueryAsync(PartnerQuery query);
    Task<Partner?> GetByIdAsync(int pkid);
    Task<int> CreateAsync(PartnerRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(PartnerRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> DeleteAsync(int pkid);
}
