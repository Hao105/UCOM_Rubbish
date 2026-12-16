using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IAuthRepository
{
    /// <summary>Active AppUser whose UserId matches (SQL collation); null when missing or IsActive = 0.</summary>
    Task<AuthUser?> FindActiveUserAsync(string userId);
    Task<IEnumerable<string>> GetRoleIdsAsync(string userId);
    /// <summary>SysConfig.configValue for configKey = 'appConfig' (raw JSON); null when absent.</summary>
    Task<string?> GetAppConfigJsonAsync();
    /// <returns>false when no active user has the given UserId.</returns>
    Task<bool> UpdateUserNameAsync(string userId, string userName);
}
