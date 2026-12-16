using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>
/// Write DTO for AppUser. No password field: on create the server sets SHA256(defaultPassword);
/// on update PasswordHash is never touched (use POST api/Auth/reset-password to reset it).
/// </summary>
public class AppUserRequest
{
    [Required, StringLength(200)]
    public string UserId { get; set; } = "";

    [Required, StringLength(200)]
    public string UserName { get; set; } = "";

    public bool IsActive { get; set; } = true;
}
