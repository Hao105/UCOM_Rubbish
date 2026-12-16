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

    public Task<string?> GetAppConfigJsonAsync() =>
        Task.FromResult<string?>($$"""{ "symmetricSecurityKey": "{{TestSigningKey}}" }""");
}
