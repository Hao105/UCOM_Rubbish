using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/courses")]
public class CoursesController(ICourseRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Course>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<Course>>> Query([FromBody] CourseQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Course>> Get(int id)
    {
        var course = await repo.GetByIdAsync(id);
        return course is null ? NotFound() : Ok(course);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] CourseRequest request)
    {
        var pkid = await repo.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid });
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] CourseRequest request) =>
        await repo.UpdateAsync(request) ? NoContent() : NotFound();

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id)
    {
        return await repo.DeleteAsync(id) switch
        {
            CourseDeleteResult.Deleted => NoContent(),
            CourseDeleteResult.InUse => Conflict(new { message = "此課程仍被其他資料表參照，無法刪除" }),
            _ => NotFound(),
        };
    }
}
