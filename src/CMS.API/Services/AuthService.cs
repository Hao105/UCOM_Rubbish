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
}

public interface IAuthService
{
    /// <returns>null when credentials are invalid (unknown / inactive user or wrong password).</returns>
    Task<LoginResponse?> LoginAsync(LoginRequest request);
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
}

public class AuthService(IAuthRepository repo, IAppConfigProvider appConfig) : IAuthService
{
    public static readonly TimeSpan TokenLifetime = TimeSpan.FromHours(24);

    public Task<bool> UpdateUserNameAsync(string userId, string userName) =>
        repo.UpdateUserNameAsync(userId, userName);

    /// <summary>Order: verify the current password, then new-password complexity, then confirmation match.</summary>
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

        var updated = await repo.UpdatePasswordAsync(userId, PasswordHasher.Hash(request.NewPassword), DateTime.Now);
        return updated ? PasswordChangeResult.Changed : PasswordChangeResult.UserNotFound;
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

        var roles = await repo.GetRoleIdsAsync(user.UserId);
        var config = await appConfig.GetAsync();

        return new LoginResponse
        {
            UserId = user.UserId,
            UserName = user.UserName,
            AccessToken = IssueToken(user, roles, config),
        };
    }

    private static string IssueToken(AuthUser user, IEnumerable<string> roleIds, AppConfig config)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.UserId),
            new(AuthClaims.UserId, user.UserId),
            new(AuthClaims.UserName, user.UserName),
        };
        claims.AddRange(roleIds.Select(r => new Claim(AuthClaims.Role, r)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config.SymmetricSecurityKey));
        var now = DateTime.UtcNow;
        var token = new JwtSecurityToken(
            claims: claims,
            notBefore: now,
            expires: now.Add(TokenLifetime),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
