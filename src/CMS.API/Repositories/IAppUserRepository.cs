using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IAppUserRepository
{
    Task<IEnumerable<AppUser>> GetAllAsync();
    Task<IEnumerable<AppUser>> QueryAsync(AppUserQuery query);
    Task<AppUser?> GetByIdAsync(string userId);
    /// <summary>Inserts with the given hash. Throws SqlException 2627 on a duplicate UserId.</summary>
    Task CreateAsync(AppUserRequest request, string passwordHash, DateTime passwordUpdatedTime);
    /// <summary>Updates UserName and IsActive only. PasswordHash is never written here.</summary>
    Task<bool> UpdateAsync(AppUserRequest request);
    Task<bool> DeleteAsync(string userId);
}
