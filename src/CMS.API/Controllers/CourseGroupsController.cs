using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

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

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CourseGroup>> Get(int id)
    {
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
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

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id)
    {
        try
        {
            return await repo.DeleteAsync(id) ? NoContent() : NotFound();
        }
        catch (SqlException ex) when (ex.Number == 547) // FK: still referenced (Course, PartnerCourseGroup)
        {
            return Conflict(new { message = "此課程群組仍被參照，無法刪除" });
        }
    }
}
