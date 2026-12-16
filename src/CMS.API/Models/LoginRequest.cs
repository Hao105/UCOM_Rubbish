using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Login credentials posted to /api/Auth/login.</summary>
public class LoginRequest
{
    [Required, StringLength(200)]
    public string UserId { get; set; } = "";

    [Required]
    public string Password { get; set; } = "";
}
