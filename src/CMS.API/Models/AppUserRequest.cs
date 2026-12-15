using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Write DTO for AppUser. PasswordHash is set by the backend and is not accepted here.</summary>
public class AppUserRequest
{
    public int Pkid { get; set; }

    [Required, StringLength(200)]
    public string UserId { get; set; } = "";

    [Required, StringLength(200)]
    public string UserName { get; set; } = "";

    public bool IsActive { get; set; } = true;

    /// <summary>n-n AppUserRole, carried as the role keys (AppUserRole.RoleId).</summary>
    public List<string> RoleIds { get; set; } = [];
}
