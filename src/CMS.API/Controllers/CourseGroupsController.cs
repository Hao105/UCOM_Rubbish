using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/course-groups")]
public class CourseGroupsController(ICourseGroupRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<CourseGroup>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<CourseGroup>>> Query([FromBody] CourseGroupQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id}")]
    public async Task<ActionResult<CourseGroup>> Get(short id)
    {
        var group = await repo.GetByIdAsync(id);
        return group is null ? NotFound() : Ok(group);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] CourseGroupRequest request)
    {
        var pkid = await repo.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid });
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] CourseGroupRequest request) =>
        await repo.UpdateAsync(request) ? NoContent() : NotFound();

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(short id)
    {
        return await repo.DeleteAsync(id) switch
        {
            CourseGroupDeleteResult.Deleted => NoContent(),
            CourseGroupDeleteResult.InUse => Conflict(new { message = "此課程群組仍被課程或廠商對應使用，無法刪除" }),
            _ => NotFound(),
        };
    }
}
