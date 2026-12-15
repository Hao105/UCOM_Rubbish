using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/publish-statuses")]
public class PublishStatusesController(IPublishStatusRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PublishStatus>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<PublishStatus>>> Query([FromBody] PublishStatusQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id}")]
    public async Task<ActionResult<PublishStatus>> Get(byte id)
    {
        var status = await repo.GetByIdAsync(id);
        return status is null ? NotFound() : Ok(status);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] PublishStatusRequest request)
    {
        // pkid is not IDENTITY: the caller supplies it, so reject duplicates explicitly.
        if (await repo.ExistsAsync(request.Pkid))
            return Conflict(new { message = $"主代碼 {request.Pkid} 已存在" });

        await repo.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = request.Pkid }, new { pkid = request.Pkid });
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] PublishStatusRequest request) =>
        await repo.UpdateAsync(request) ? NoContent() : NotFound();

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(byte id)
    {
        return await repo.DeleteAsync(id) switch
        {
            PublishStatusDeleteResult.Deleted => NoContent(),
            PublishStatusDeleteResult.InUse => Conflict(new { message = "此發布狀態已被課程或促銷活動使用，無法刪除" }),
            _ => NotFound(),
        };
    }
}
