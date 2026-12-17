using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;

namespace CMS.API.Authorization;

/// <summary>
/// Marks an endpoint that a token with a pending password change (pwd_change_required) may call.
/// Only change-password carries it; every other endpoint is 403 for such a token.
/// </summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class, Inherited = true)]
public sealed class AllowPendingPasswordChangeAttribute : Attribute;

/// <summary>Part of the global DefaultPolicy and FallbackPolicy: fails for a pending token unless the endpoint allows it.</summary>
public sealed class NoPendingPasswordChangeRequirement : IAuthorizationRequirement;

public sealed class NoPendingPasswordChangeHandler : AuthorizationHandler<NoPendingPasswordChangeRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, NoPendingPasswordChangeRequirement requirement)
    {
        if (!context.User.HasClaim(c => c.Type == AuthClaims.PasswordChangeRequired))
        {
            context.Succeed(requirement);
            return Task.CompletedTask;
        }

        var allowed = context.Resource is HttpContext http
                      && http.GetEndpoint()?.Metadata.GetMetadata<AllowPendingPasswordChangeAttribute>() is not null;
        if (allowed) context.Succeed(requirement);
        else context.Fail(); // a failed requirement is a 403 for the signed-in user, not a 401
        return Task.CompletedTask;
    }
}
