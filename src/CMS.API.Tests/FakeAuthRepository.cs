using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;

namespace CMS.API.Tests;

/// <summary>In-memory IAuthRepository. Test passwords and the signing key are fixtures, not the real ones.</summary>
public class FakeAuthRepository : IAuthRepository
{
    public const string TestSigningKey = "unit-test-signing-key-0123456789abcdef";
    public const string AlicePassword = "Alice#Test1";

    private readonly List<AuthUser> _users =
    [
        new() { UserId = "alice", UserName = "Alice", IsActive = true, PasswordHash = PasswordHasher.Hash(AlicePassword) },
        new() { UserId = "bob", UserName = "Bob", IsActive = false, PasswordHash = PasswordHasher.Hash("Bob#Test123") },
        new() { UserId = "carol", UserName = "Carol", IsActive = true, PasswordHash = PasswordHasher.Hash("Carol#Test1") },
    ];
    private readonly Dictionary<string, List<string>> _roles = new()
    {
        ["alice"] = ["Admin", "User"],
        ["bob"] = ["User"],
    };

    public Task<AuthUser?> FindActiveUserAsync(string userId) =>
        Task.FromResult(_users.FirstOrDefault(u => u.IsActive && u.UserId.Equals(userId, StringComparison.OrdinalIgnoreCase)));

    public Task<IEnumerable<string>> GetRoleIdsAsync(string userId) =>
        Task.FromResult<IEnumerable<string>>(_roles.GetValueOrDefault(userId) ?? []);

    public string? UserNameOf(string userId) => _users.FirstOrDefault(u => u.UserId == userId)?.UserName;

    public Task<bool> UpdateUserNameAsync(string userId, string userName)
    {
        var user = _users.FirstOrDefault(u => u.IsActive && u.UserId == userId);
        if (user is null) return Task.FromResult(false);
        user.UserName = userName;
        return Task.FromResult(true);
    }

    public Task<string?> GetAppConfigJsonAsync() =>
        Task.FromResult<string?>($$"""{ "symmetricSecurityKey": "{{TestSigningKey}}" }""");
}
