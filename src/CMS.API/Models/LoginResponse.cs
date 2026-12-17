namespace CMS.API.Models;

/// <summary>Profile returned on successful login. Never carries PasswordHash.</summary>
public class LoginResponse
{
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
    /// <summary>True when the user signed in with the default password: AccessToken may only change the password.</summary>
    public bool MustChangePassword { get; set; }
    public string AccessToken { get; set; } = "";
}
