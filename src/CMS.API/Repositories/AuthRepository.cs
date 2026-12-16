using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public class AuthRepository(IDbConnectionFactory db) : IAuthRepository
{
    public async Task<AuthUser?> FindActiveUserAsync(string userId)
    {
        using var conn = db.Create();
        return await conn.QuerySingleOrDefaultAsync<AuthUser>("""
            SELECT UserId, UserName, IsActive, PasswordHash
            FROM AppUser
            WHERE UserId = @userId AND IsActive = 1
            """, new { userId });
    }

    public async Task<IEnumerable<string>> GetRoleIdsAsync(string userId)
    {
        using var conn = db.Create();
        return await conn.QueryAsync<string>(
            "SELECT RoleId FROM AppUserRole WHERE UserId = @userId ORDER BY RoleId", new { userId });
    }

    public async Task<string?> GetAppConfigJsonAsync()
    {
        using var conn = db.Create();
        return await conn.ExecuteScalarAsync<string?>(
            "SELECT configValue FROM SysConfig WHERE configKey = 'appConfig'");
    }

    public async Task<bool> UpdateUserNameAsync(string userId, string userName)
    {
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync(
            "UPDATE AppUser SET UserName = @userName WHERE UserId = @userId AND IsActive = 1",
            new { userId, userName });
        return rows > 0;
    }

    public async Task<bool> UpdatePasswordAsync(string userId, string passwordHash, DateTime updatedAt)
    {
        using var conn = db.Create();
        var rows = await conn.ExecuteAsync("""
            UPDATE AppUser
            SET PasswordHash = @passwordHash, PasswordUpdatedTime = @updatedAt
            WHERE UserId = @userId AND IsActive = 1
            """, new { userId, passwordHash, updatedAt });
        return rows > 0;
    }
}
