using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>Body of PUT /api/Auth/profile. Only UserName is accepted; any other field (incl. UserId) is ignored.</summary>
public class ProfileUpdateRequest
{
    [Required, StringLength(200)]
    public string UserName { get; set; } = "";
}

public class ProfileResponse
{
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
}
