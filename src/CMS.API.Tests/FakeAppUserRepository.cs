using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IAppUserRepository that mimics the SQL behaviour, so API tests don't need a database.</summary>
public class FakeAppUserRepository : IAppUserRepository
{
    private readonly List<AppUser> _users =
    [
        new() { Pkid = 1, UserId = "helen", UserName = "Helen Chen", IsActive = true, PasswordUpdatedTime = new DateTime(2026, 3, 10, 15, 30, 0) },
        new() { Pkid = 2, UserId = "miles", UserName = "Miles Sun", IsActive = true },
        new() { Pkid = 3, UserId = "jenny", UserName = "Jenny Lin", IsActive = false },
    ];
    private readonly Dictionary<string, List<string>> _userRoles = new() { ["helen"] = ["Admin"] };
    private int _nextPkid = 4;

    /// <summary>Stands in for SysConfig 'appConfig'.</summary>
    public string? ConfigValue { get; set; } = """{"defaultPassword":"test-default"}""";

    /// <summary>Stands in for the PasswordHash column.</summary>
    public Dictionary<string, string> Hashes { get; } = new() { ["helen"] = "original-hash" };

    public IReadOnlyList<AppUser> Users => _users;
    public IReadOnlyList<string> RolesOf(string userId) => _userRoles.GetValueOrDefault(userId) ?? [];

    public Task<IEnumerable<AppUser>> GetAllAsync() => QueryAsync(new AppUserQuery());

    public Task<IEnumerable<AppUser>> QueryAsync(AppUserQuery q)
    {
        IEnumerable<AppUser> rows = _users;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(u => u.UserId.Contains(k, StringComparison.OrdinalIgnoreCase)
                || u.UserName.Contains(k, StringComparison.OrdinalIgnoreCase));
        }
        if (q.IsActive is not null) rows = rows.Where(u => u.IsActive == q.IsActive);
        if (!string.IsNullOrWhiteSpace(q.RoleId)) rows = rows.Where(u => RolesOf(u.UserId).Contains(q.RoleId));
        if (q.PasswordUpdatedFrom is not null) rows = rows.Where(u => DateOf(u) >= q.PasswordUpdatedFrom);
        if (q.PasswordUpdatedTo is not null) rows = rows.Where(u => DateOf(u) <= q.PasswordUpdatedTo);
        return Task.FromResult<IEnumerable<AppUser>>(rows.OrderBy(u => u.UserId).Select(WithCount).ToList());
    }

    public Task<AppUser?> GetByIdAsync(int pkid)
    {
        var u = _users.FirstOrDefault(x => x.Pkid == pkid);
        if (u is null) return Task.FromResult<AppUser?>(null);
        var copy = WithCount(u);
        copy.Roles = RolesOf(u.UserId).Select(r => new RoleLookup { Pkid = 1, RoleId = r, RoleName = r }).ToList();
        return Task.FromResult<AppUser?>(copy);
    }

    public Task<bool> UserIdExistsAsync(string userId) =>
        Task.FromResult(_users.Any(u => string.Equals(u.UserId, userId, StringComparison.OrdinalIgnoreCase)));

    public Task<int> CreateAsync(AppUserRequest req)
    {
        var hash = DefaultPassword.HashFromConfig(ConfigValue);
        var user = new AppUser { Pkid = _nextPkid++, UserId = req.UserId, UserName = req.UserName, IsActive = req.IsActive };
        _users.Add(user);
        Hashes[user.UserId] = hash;
        _userRoles[user.UserId] = req.RoleIds.Distinct().ToList();
        return Task.FromResult(user.Pkid);
    }

    public Task<bool> UpdateAsync(AppUserRequest req)
    {
        var u = _users.FirstOrDefault(x => x.Pkid == req.Pkid);
        if (u is null) return Task.FromResult(false);
        u.UserName = req.UserName;
        u.IsActive = req.IsActive;
        _userRoles[u.UserId] = req.RoleIds.Distinct().ToList();
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(int pkid)
    {
        var u = _users.FirstOrDefault(x => x.Pkid == pkid);
        if (u is null) return Task.FromResult(false);
        _users.Remove(u);
        _userRoles.Remove(u.UserId);
        return Task.FromResult(true);
    }

    private static DateOnly? DateOf(AppUser u) =>
        u.PasswordUpdatedTime is { } t ? DateOnly.FromDateTime(t) : null;

    private AppUser WithCount(AppUser u) => new()
    {
        Pkid = u.Pkid, UserId = u.UserId, UserName = u.UserName, IsActive = u.IsActive,
        PasswordUpdatedTime = u.PasswordUpdatedTime, RoleCount = RolesOf(u.UserId).Count
    };
}
