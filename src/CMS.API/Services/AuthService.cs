using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.IdentityModel.Tokens;

namespace CMS.API.Services;

/// <summary>JWT claim names shared by token issuance and the API.</summary>
public static class AuthClaims
{
    public const string UserId = "userId";
    public const string UserName = "userName";
    public const string Role = "role";
    /// <summary>Present (value "true") only on the restricted token of a user who still has the default password.</summary>
    public const string PasswordChangeRequired = "pwd_change_required";
}

public interface IAuthService
{
    /// <returns>null when credentials are invalid (unknown / inactive user or wrong password).</returns>
    Task<LoginResponse?> LoginAsync(LoginRequest request);
    /// <summary>A normal session token for an active user (no pending password change). null when no active user matches.</summary>
    Task<LoginResponse?> IssueSessionAsync(string userId);
    /// <returns>false when no active user has the given UserId.</returns>
    Task<bool> UpdateUserNameAsync(string userId, string userName);
    Task<PasswordChangeResult> ChangePasswordAsync(string userId, ChangePasswordRequest request);
    /// <summary>Sets PasswordHash = SHA256(defaultPassword) and PasswordUpdatedTime = now. false when no active user matches.</summary>
    Task<bool> ResetPasswordAsync(string userId);
}

public enum PasswordChangeResult
{
    Changed,
    UserNotFound,
    CurrentPasswordIncorrect,
    WeakNewPassword,
    ConfirmationMismatch,
    SameAsCurrent,
    IsDefaultPassword,
}

public class AuthService(IAuthRepository repo, IAppConfigProvider appConfig) : IAuthService
{
    public static readonly TimeSpan TokenLifetime = TimeSpan.FromHours(24);
    /// <summary>Short-lived: the token can only be used to change the password.</summary>
    public static readonly TimeSpan PendingPasswordChangeLifetime = TimeSpan.FromMinutes(15);

    public Task<bool> UpdateUserNameAsync(string userId, string userName) =>
        repo.UpdateUserNameAsync(userId, userName);

    /// <summary>
    /// Order: current password, then new-password complexity, then confirmation match, then the new password
    /// must differ from the current one and from the default password.
    /// </summary>
    public async Task<PasswordChangeResult> ChangePasswordAsync(string userId, ChangePasswordRequest request)
    {
        var user = await repo.FindActiveUserAsync(userId);
        if (user is null) return PasswordChangeResult.UserNotFound;
        if (!PasswordHasher.Matches(request.CurrentPassword, user.PasswordHash))
            return PasswordChangeResult.CurrentPasswordIncorrect;
        if (!PasswordPolicy.IsValid(request.NewPassword))
            return PasswordChangeResult.WeakNewPassword;
        if (request.NewPassword != request.ConfirmNewPassword)
            return PasswordChangeResult.ConfirmationMismatch;
        if (PasswordHasher.Matches(request.NewPassword, user.PasswordHash))
            return PasswordChangeResult.SameAsCurrent;
        var defaultHash = (await appConfig.GetAsync()).DefaultPasswordHash();
        if (PasswordHasher.Matches(request.NewPassword, defaultHash))
            return PasswordChangeResult.IsDefaultPassword;

        var updated = await repo.UpdatePasswordAsync(userId, PasswordHasher.Hash(request.NewPassword), DateTime.Now);
        return updated ? PasswordChangeResult.Changed : PasswordChangeResult.UserNotFound;
    }

    public async Task<LoginResponse?> IssueSessionAsync(string userId)
    {
        var user = await repo.FindActiveUserAsync(userId);
        if (user is null) return null;

        var roles = await repo.GetRoleIdsAsync(user.UserId);
        var config = await appConfig.GetAsync();
        return new LoginResponse
        {
            UserId = user.UserId,
            UserName = user.UserName,
            AccessToken = IssueToken(BaseClaims(user), roles, config.SymmetricSecurityKey, TokenLifetime),
        };
    }
    public async Task<bool> ResetPasswordAsync(string userId)
    {
        var hash = (await appConfig.GetAsync()).DefaultPasswordHash(); // read at runtime, never hard-coded
        return await repo.UpdatePasswordAsync(userId, hash, DateTime.Now);
    }

    public async Task<LoginResponse?> LoginAsync(LoginRequest request)
    {
        var user = await repo.FindActiveUserAsync(request.UserId);
        // Exact UserId match: SQL collation may be case-insensitive, so re-check ordinally.
        if (user is null || !string.Equals(user.UserId, request.UserId, StringComparison.Ordinal))
            return null;
        if (!PasswordHasher.Matches(request.Password, user.PasswordHash))
            return null;

        var config = await appConfig.GetAsync();

        // Signed in with the default password: the only thing this token may do is change it. Roles are left out.
        if (PasswordHasher.Matches(request.Password, config.DefaultPasswordHash()))
        {
            var pendingClaims = BaseClaims(user);
            pendingClaims.Add(new Claim(AuthClaims.PasswordChangeRequired, "true"));
            return new LoginResponse
            {
                UserId = user.UserId,
                UserName = user.UserName,
                MustChangePassword = true,
                AccessToken = IssueToken(pendingClaims, [], config.SymmetricSecurityKey, PendingPasswordChangeLifetime),
            };
        }

        var roles = await repo.GetRoleIdsAsync(user.UserId);
        return new LoginResponse
        {
            UserId = user.UserId,
            UserName = user.UserName,
            AccessToken = IssueToken(BaseClaims(user), roles, config.SymmetricSecurityKey, TokenLifetime),
        };
    }

    private static List<Claim> BaseClaims(AuthUser user) =>
    [
        new(JwtRegisteredClaimNames.Sub, user.UserId),
        new(AuthClaims.UserId, user.UserId),
        new(AuthClaims.UserName, user.UserName),
    ];

    private static string IssueToken(List<Claim> claims, IEnumerable<string> roleIds, string signingKey, TimeSpan lifetime)
    {
        claims.AddRange(roleIds.Select(r => new Claim(AuthClaims.Role, r)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey));
        var now = DateTime.UtcNow;
        var token = new JwtSecurityToken(
            claims: claims,
            notBefore: now,
            expires: now.Add(lifetime),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
