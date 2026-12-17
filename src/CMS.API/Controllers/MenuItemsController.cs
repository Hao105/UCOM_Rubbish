using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

/// <summary>Menu editor API. Admin only: the whole menu tree is administered here.</summary>
[ApiController]
[Route("api/menu-items")]
[Authorize(Roles = "Admin")]
public class MenuItemsController(IMenuItemRepository repo) : ControllerBase
{
    private const string RouteTakenMessage = "此路由已被其他選單項目使用。";

    [HttpGet]
    public async Task<ActionResult<IEnumerable<MenuItem>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpGet("{id:int}")]
    public async Task<ActionResult<MenuItem>> Get(int id)
    {
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] MenuItemRequest request)
    {
        request.Pkid = 0; // a new row has no id; a client-sent pkid must not look like "itself"
        Normalize(request);
        var error = MenuItemRules.Validate(request, (await repo.GetAllAsync()).ToList());
        if (error is not null) return BadRequest(new { message = error });

        var (status, pkid) = await repo.CreateAsync(request);
        return status switch
        {
            MenuItemWrite.RouteTaken => Conflict(new { message = RouteTakenMessage }),
            MenuItemWrite.ParentNotFound => BadRequest(new { message = MenuItemRules.ParentNotFoundMessage }),
            _ => CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid }),
        };
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult> Update(int id, [FromBody] MenuItemRequest request)
    {
        request.Pkid = id;
        Normalize(request);
        var error = MenuItemRules.Validate(request, (await repo.GetAllAsync()).ToList());
        if (error is not null) return BadRequest(new { message = error });

        return await repo.UpdateAsync(request) switch
        {
            MenuItemWrite.Ok => NoContent(),
            MenuItemWrite.RouteTaken => Conflict(new { message = RouteTakenMessage }),
            MenuItemWrite.ParentNotFound => BadRequest(new { message = MenuItemRules.ParentNotFoundMessage }),
            MenuItemWrite.Granted => Conflict(new { message = "此選單項目仍有角色授權，無法改為群組。請先在「選單授權」取消授權。" }),
            _ => NotFound(),
        };
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id) =>
        await repo.DeleteAsync(id) switch
        {
            MenuItemDelete.Deleted => NoContent(),
            MenuItemDelete.Referenced => Conflict(new { message = "此選單項目仍有子項目或角色授權，無法刪除。" }),
            _ => NotFound(),
        };

    /// <summary>Blank route means no route; surrounding spaces are not part of labels or routes.</summary>
    private static void Normalize(MenuItemRequest r)
    {
        r.Route = string.IsNullOrWhiteSpace(r.Route) ? null : r.Route.Trim();
        r.Icon = string.IsNullOrWhiteSpace(r.Icon) ? null : r.Icon.Trim();
        r.LabelEn = r.LabelEn.Trim();
        r.LabelZh = r.LabelZh.Trim();
    }
}
