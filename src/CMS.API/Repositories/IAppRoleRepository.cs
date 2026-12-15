using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IAppRoleRepository
{
    Task<IEnumerable<AppRole>> GetAllAsync();
    Task<IEnumerable<AppRole>> QueryAsync(AppRoleQuery query);
    Task<AppRole?> GetByIdAsync(int pkid);
    Task<bool> RoleIdExistsAsync(string roleId);
    Task<int> CreateAsync(AppRoleRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(AppRoleRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> DeleteAsync(int pkid);
}
