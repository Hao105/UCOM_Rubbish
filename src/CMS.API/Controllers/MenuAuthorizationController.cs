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
        var ids = request.MenuItemIds!.Distinct().ToList(); // [Required]: null never gets here
        var error = MenuAuthorizationRules.Validate(ids, (await items.GetAllAsync()).ToList());
        if (error is not null) return BadRequest(new { message = error });

        return await auth.ReplaceGrantsAsync(roleId, ids) switch
        {
            MenuAuthorizationWrite.Ok => NoContent(),
            MenuAuthorizationWrite.InvalidItem => BadRequest(new { message = "部分選單項目已被刪除或改為群組，請重新載入後再試。" }),
            MenuAuthorizationWrite.Conflict => Conflict(new { message = "此角色的授權同時被其他人修改，請重新載入後再試。" }),
            _ => NotFound(),
        };
    }
}
