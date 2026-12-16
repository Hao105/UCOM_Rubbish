using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace CMS.API.Services;

/// <summary>Validation rules for tokens issued by AuthService (HS256, key from SysConfig appConfig).</summary>
public static class JwtValidation
{
    public static TokenValidationParameters ParametersFor(string symmetricSecurityKey) => new()
    {
        ValidateIssuer = false,
        ValidateAudience = false,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(symmetricSecurityKey)),
        RoleClaimType = AuthClaims.Role,
        NameClaimType = AuthClaims.UserId,
    };
}
