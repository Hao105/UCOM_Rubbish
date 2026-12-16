using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Admin reset target. No password fields: the new password is always the system default.</summary>
public class ResetPasswordRequest
{
    [Required, StringLength(200)]
    public string UserId { get; set; } = "";
}
