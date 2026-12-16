using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

/// <summary>Menu authorization API: which menu leaves each AppRole can see. Admin only.</summary>
[ApiController]
[Route("api/menu-authorization")]
[Authorize(Roles = "Admin")]
public class MenuAuthorizationController(IMenuAuthorizationRepository auth, IMenuItemRepository items) : ControllerBase
{
    [HttpGet("{roleId}")]
    public async Task<ActionResult<MenuAuthorizationResponse>> Get(string roleId)
    {
        if (!await auth.RoleExistsAsync(roleId)) return NotFound();
        var ids = await auth.GetGrantedItemIdsAsync(roleId);
        return Ok(new MenuAuthorizationResponse(roleId, ids.ToList()));
    }

    [HttpPut("{roleId}")]
    public async Task<ActionResult> Save(string roleId, [FromBody] MenuAuthorizationRequest request)
    {
        var error = MenuAuthorizationRules.Validate(request.MenuItemIds, (await items.GetAllAsync()).ToList());
        if (error is not null) return BadRequest(new { message = error });

        return await auth.ReplaceGrantsAsync(roleId, request.MenuItemIds.Distinct().ToList()) switch
        {
            MenuAuthorizationWrite.Ok => NoContent(),
            _ => NotFound(),
        };
    }
}
