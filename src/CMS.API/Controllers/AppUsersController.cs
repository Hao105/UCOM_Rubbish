using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CMS.API.Controllers;

/// <summary>AppUser maintenance is an administrator task (系統管理 Admin).</summary>
[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/app-users")]
public class AppUsersController(IAppUserRepository repo, IAppConfigProvider appConfig) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<AppUser>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<AppUser>>> Query([FromBody] AppUserQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id}")]
    public async Task<ActionResult<AppUser>> Get(string id)
    {
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] AppUserRequest request)
    {
        // The initial password is the system default from SysConfig, hashed server-side. Nothing is accepted from the client.
        var hash = (await appConfig.GetAsync()).DefaultPasswordHash();
        try
        {
            await repo.CreateAsync(request, hash, DateTime.Now);
        }
        catch (SqlException ex) when (ex.Number is 2627 or 2601) // duplicate UserId (PK)
        {
            return Conflict(new { message = "此使用者代碼已存在" });
        }
        return CreatedAtAction(nameof(Get), new { id = request.UserId }, new { userId = request.UserId });
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] AppUserRequest request) =>
        await repo.UpdateAsync(request) ? NoContent() : NotFound();

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(string id)
    {
        try
        {
            return await repo.DeleteAsync(id) ? NoContent() : NotFound();
        }
        catch (SqlException ex) when (ex.Number == 547) // still referenced (e.g. AppUserRole)
        {
            return Conflict(new { message = "此使用者仍被其他資料參照，無法刪除" });
        }
    }
}
