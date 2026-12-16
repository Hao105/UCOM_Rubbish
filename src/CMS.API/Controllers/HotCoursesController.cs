using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/hot-courses")]
public class HotCoursesController(IHotCourseRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<HotCourse>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<HotCourse>>> Query([FromBody] HotCourseQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<HotCourse>> Get(int id)
    {
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] HotCourseRequest request)
    {
        try
        {
            var pkid = await repo.CreateAsync(request);
            return CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid });
        }
        catch (CourseNotFoundException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] HotCourseRequest request)
    {
        try
        {
            return await repo.UpdateAsync(request) ? NoContent() : NotFound();
        }
        catch (CourseNotFoundException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id) =>
        await repo.DeleteAsync(id) ? NoContent() : NotFound();
}
