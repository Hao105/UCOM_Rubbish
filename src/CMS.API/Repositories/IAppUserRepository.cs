using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IAppUserRepository
{
    Task<IEnumerable<AppUser>> GetAllAsync();
    Task<IEnumerable<AppUser>> QueryAsync(AppUserQuery query);
    Task<AppUser?> GetByIdAsync(int pkid);
    Task<bool> UserIdExistsAsync(string userId);
    /// <summary>Creates the user with the hashed default password from SysConfig.</summary>
    /// <exception cref="Data.DefaultPasswordNotConfiguredException">Nothing is inserted.</exception>
    Task<int> CreateAsync(AppUserRequest request);
    /// <summary>Never changes the password.</summary>
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> UpdateAsync(AppUserRequest request);
    /// <returns>false when no row with the given pkid exists.</returns>
    Task<bool> DeleteAsync(int pkid);
}
