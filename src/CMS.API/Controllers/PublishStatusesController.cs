using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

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

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PublishStatus>> Get(int id)
    {
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] PublishStatusRequest request)
    {
        if (await repo.PkidExistsAsync(request.Pkid))
            return Conflict(new { message = $"主代碼 {request.Pkid} 已存在" });

        await repo.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = request.Pkid }, new { pkid = request.Pkid });
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] PublishStatusRequest request) =>
        await repo.UpdateAsync(request) ? NoContent() : NotFound();

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id)
    {
        try
        {
            return await repo.DeleteAsync(id) ? NoContent() : NotFound();
        }
        catch (SqlException ex) when (ex.Number == 547) // FK: still referenced (e.g. by Course)
        {
            return Conflict(new { message = "此上架狀態仍被課程參照，無法刪除" });
        }
    }
}
