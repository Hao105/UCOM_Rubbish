using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IAppRoleRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakeAppRoleRepository : IAppRoleRepository
{
    private readonly List<AppRole> _roles =
    [
        new() { Pkid = 1, RoleId = "Admin", RoleName = "Administrator", PermissionLevel = 1, Description = "系統管理員" },
        new() { Pkid = 2, RoleId = "User", RoleName = "User", PermissionLevel = 100, Description = "一般使用者" },
        new() { Pkid = 3, RoleId = "Editor", RoleName = "Content Editor", PermissionLevel = 50, Description = null },
    ];
    private readonly Dictionary<string, List<string>> _userRoles = new() { ["Admin"] = ["helen"] };
    private int _nextPkid = 4;

    /// <summary>RoleIds that still have RoleMenuItem rows (FK_RoleMenuItem_AppRole blocks their delete).</summary>
    public HashSet<string> RolesWithMenuGrants { get; } = [];

    public IReadOnlyList<AppRole> Roles => _roles;
    public IReadOnlyList<string> UsersOf(string roleId) => _userRoles.GetValueOrDefault(roleId) ?? [];

    public Task<IEnumerable<AppRole>> GetAllAsync() =>
        Task.FromResult<IEnumerable<AppRole>>(_roles.OrderBy(r => r.RoleId).Select(WithCount).ToList());

    public Task<IEnumerable<AppRole>> QueryAsync(AppRoleQuery q)
    {
        IEnumerable<AppRole> rows = _roles;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(r => Contains(r.RoleId, k) || Contains(r.RoleName, k) || Contains(r.Description, k));
        }
        if (q.PermissionLevelFrom is not null) rows = rows.Where(r => r.PermissionLevel >= q.PermissionLevelFrom);
        if (q.PermissionLevelTo is not null) rows = rows.Where(r => r.PermissionLevel <= q.PermissionLevelTo);
        return Task.FromResult<IEnumerable<AppRole>>(rows.OrderBy(r => r.RoleId).Select(WithCount).ToList());
    }

    public Task<AppRole?> GetByIdAsync(int pkid)
    {
        var r = _roles.FirstOrDefault(x => x.Pkid == pkid);
        if (r is null) return Task.FromResult<AppRole?>(null);
        var copy = WithCount(r);
        copy.Users = UsersOf(r.RoleId).Select(u => new UserLookup { UserId = u, UserName = u }).ToList();
        return Task.FromResult<AppRole?>(copy);
    }

    public Task<bool> RoleIdExistsAsync(string roleId) =>
        Task.FromResult(_roles.Any(r => string.Equals(r.RoleId, roleId, StringComparison.OrdinalIgnoreCase)));

    public Task<int> CreateAsync(AppRoleRequest req)
    {
        var role = new AppRole
        {
            Pkid = _nextPkid++, RoleId = req.RoleId, RoleName = req.RoleName,
            PermissionLevel = req.PermissionLevel, Description = req.Description
        };
        _roles.Add(role);
        _userRoles[role.RoleId] = req.UserIds.Distinct().ToList();
        return Task.FromResult(role.Pkid);
    }

    public Task<bool> UpdateAsync(AppRoleRequest req)
    {
        var r = _roles.FirstOrDefault(x => x.Pkid == req.Pkid);
        if (r is null) return Task.FromResult(false);
        r.RoleName = req.RoleName;
        r.PermissionLevel = req.PermissionLevel;
        r.Description = req.Description;
        _userRoles[r.RoleId] = req.UserIds.Distinct().ToList();
        return Task.FromResult(true);
    }

    public Task<AppRoleDelete> DeleteAsync(int pkid)
    {
        var r = _roles.FirstOrDefault(x => x.Pkid == pkid);
        if (r is null) return Task.FromResult(AppRoleDelete.NotFound);
        if (RolesWithMenuGrants.Contains(r.RoleId)) return Task.FromResult(AppRoleDelete.Referenced);
        _roles.Remove(r);
        _userRoles.Remove(r.RoleId);
        return Task.FromResult(AppRoleDelete.Deleted);
    }

    private AppRole WithCount(AppRole r) => new()
    {
        Pkid = r.Pkid, RoleId = r.RoleId, RoleName = r.RoleName, PermissionLevel = r.PermissionLevel,
        Description = r.Description, UserCount = UsersOf(r.RoleId).Count
    };

    private static bool Contains(string? s, string k) => s?.Contains(k, StringComparison.OrdinalIgnoreCase) == true;
}
