using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/menu")]
[Authorize]
public class MenuController(IMenuRepository repo) : ControllerBase
{
    /// <summary>The sidebar tree for the signed-in user, built from the role claims in the JWT.</summary>
    [HttpGet("me")]
    public async Task<ActionResult<IEnumerable<MenuNode>>> Me()
    {
        var roles = User.FindAll(AuthClaims.Role).Select(c => c.Value).Distinct().ToList();
        if (roles.Count == 0) return Ok(Array.Empty<MenuNode>());

        var items = await repo.GetActiveItemsAsync();
        var granted = (await repo.GetGrantedItemIdsAsync(roles)).ToHashSet();
        return Ok(MenuTree.Build(items, granted));
    }
}
