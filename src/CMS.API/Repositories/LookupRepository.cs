using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public interface ILookupRepository
{
    Task<IEnumerable<UserLookup>> GetAppUsersAsync();
}

public class LookupRepository(IDbConnectionFactory db) : ILookupRepository
{
    public async Task<IEnumerable<UserLookup>> GetAppUsersAsync()
    {
        using var conn = db.Create();
        return await conn.QueryAsync<UserLookup>(
            "SELECT UserId, UserName FROM AppUser ORDER BY UserName");
    }
}
