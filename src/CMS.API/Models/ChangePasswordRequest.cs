using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Body of POST /api/Auth/change-password. Plain passwords only leave the client here; hashes never do.</summary>
public class ChangePasswordRequest
{
    [Required]
    public string CurrentPassword { get; set; } = "";

    [Required]
    public string NewPassword { get; set; } = "";

    [Required]
    public string ConfirmNewPassword { get; set; } = "";
}
