using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IAppUserRepository. Keeps PasswordHash privately so tests can check it without exposing it.</summary>
public class FakeAppUserRepository : IAppUserRepository
{
    private readonly Dictionary<string, string> _hashes = new()
    {
        ["alice"] = "HASH-ALICE",
        ["carol"] = "HASH-CAROL",
        ["dave"] = "HASH-DAVE",
    };

    public List<AppUser> Items { get; } =
    [
        new() { Pkid = 1, UserId = "alice", UserName = "Alice", IsActive = true },
        new() { Pkid = 2, UserId = "carol", UserName = "Carol", IsActive = true },
        new() { Pkid = 3, UserId = "dave", UserName = "Dave", IsActive = false },
    ];

    private int _next = 4;

    public string? HashOf(string userId) => _hashes.GetValueOrDefault(userId);

    public Task<IEnumerable<AppUser>> GetAllAsync() =>
        Task.FromResult<IEnumerable<AppUser>>(Items.OrderBy(i => i.UserId).ToList());

    public Task<IEnumerable<AppUser>> QueryAsync(AppUserQuery q)
    {
        IEnumerable<AppUser> rows = Items;
        if (!string.IsNullOrWhiteSpace(q.Keyword))
        {
            var k = q.Keyword.Trim();
            rows = rows.Where(i => i.UserId.Contains(k, StringComparison.OrdinalIgnoreCase)
                                   || i.UserName.Contains(k, StringComparison.OrdinalIgnoreCase));
        }
        if (q.IsActive is { } active) rows = rows.Where(i => i.IsActive == active);
        return Task.FromResult<IEnumerable<AppUser>>(rows.OrderBy(i => i.UserId).ToList());
    }

    public Task<AppUser?> GetByIdAsync(string userId) =>
        Task.FromResult(Items.FirstOrDefault(i => i.UserId == userId));

    public Task CreateAsync(AppUserRequest r, string passwordHash, DateTime passwordUpdatedTime)
    {
        Items.Add(new AppUser
        {
            Pkid = _next++, UserId = r.UserId, UserName = r.UserName, IsActive = r.IsActive,
            PasswordUpdatedTime = passwordUpdatedTime,
        });
        _hashes[r.UserId] = passwordHash;
        return Task.CompletedTask;
    }

    public Task<bool> UpdateAsync(AppUserRequest r)
    {
        var u = Items.FirstOrDefault(i => i.UserId == r.UserId);
        if (u is null) return Task.FromResult(false);
        u.UserName = r.UserName;
        u.IsActive = r.IsActive;
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(string userId) =>
        Task.FromResult(Items.RemoveAll(i => i.UserId == userId) > 0);
}
