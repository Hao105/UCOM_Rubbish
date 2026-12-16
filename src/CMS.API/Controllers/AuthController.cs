using System.Security.Claims;
using CMS.API.Models;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/Auth")]
public class AuthController(IAuthService auth) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous] // opts out of the global fallback policy; profile actions below stay protected
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        var result = await auth.LoginAsync(request);
        // Generic message: do not reveal which check failed.
        return result is null ? Unauthorized(new { message = "invalid credentials" }) : Ok(result);
    }

    /// <summary>Changes the signed-in user's UserName. The target row is the JWT's userId, never the body.</summary>
    [HttpPut("profile")]
    public async Task<ActionResult<ProfileResponse>> UpdateProfile([FromBody] ProfileUpdateRequest request)
    {
        var userId = User.FindFirstValue(AuthClaims.UserId);
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var userName = request.UserName.Trim();
        if (userName.Length == 0) return BadRequest(new { message = "UserName is required." });

        return await auth.UpdateUserNameAsync(userId, userName)
            ? Ok(new ProfileResponse { UserId = userId, UserName = userName })
            : NotFound();
    }

    /// <summary>Changes the signed-in user's own password. The target row is the JWT's userId.</summary>
    [HttpPost("change-password")]
    public async Task<ActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var userId = User.FindFirstValue(AuthClaims.UserId);
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        return await auth.ChangePasswordAsync(userId, request) switch
        {
            PasswordChangeResult.Changed => NoContent(),
            PasswordChangeResult.UserNotFound => NotFound(),
            PasswordChangeResult.CurrentPasswordIncorrect => BadRequest(new { message = "current password is incorrect" }),
            PasswordChangeResult.WeakNewPassword => BadRequest(new { message = PasswordPolicy.Message }),
            PasswordChangeResult.ConfirmationMismatch => BadRequest(new { message = "new password and confirmation do not match" }),
            _ => BadRequest(),
        };
    }

    /// <summary>Admin only: resets another user's password to the system default. Returns only 204/404.</summary>
    [HttpPost("reset-password")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult> ResetPassword([FromBody] ResetPasswordRequest request) =>
        await auth.ResetPasswordAsync(request.UserId) ? NoContent() : NotFound();
}
