using CMS.API.Models;

namespace CMS.API.Repositories;

public enum AppRoleDelete { Deleted, NotFound, Referenced }

public interface IAppRoleRepository
{
    Task<IEnumerable<AppRole>> GetAllAsync();
    Task<IEnumerable<AppRole>> QueryAsync(AppRoleQuery query);
    Task<AppRole?> GetByIdAsync(int pkid);
    Task<bool> RoleIdExistsAsync(string roleId);
    Task<int> CreateAsync(AppRoleRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(AppRoleRequest request);
    /// <summary>Removes the role and its AppUserRole rows. Referenced when it still has menu grants (FK).</summary>
    Task<AppRoleDelete> DeleteAsync(int pkid);
}
