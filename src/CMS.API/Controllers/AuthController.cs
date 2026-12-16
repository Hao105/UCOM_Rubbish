using CMS.API.Models;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[AllowAnonymous] // opts out of the global fallback policy
[Route("api/Auth")]
public class AuthController(IAuthService auth) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        var result = await auth.LoginAsync(request);
        // Generic message: do not reveal which check failed.
        return result is null ? Unauthorized(new { message = "invalid credentials" }) : Ok(result);
    }
}
