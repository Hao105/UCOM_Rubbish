using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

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
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] CourseRequest request)
    {
        if (DateRangeError(request) is { } error) return BadRequest(new { message = error });
        try
        {
            var pkid = await repo.CreateAsync(request);
            return CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid });
        }
        catch (SqlException ex) when (ex.Number == 547) // FK: Partner / CourseGroup / PublishStatus / JobCategory not found
        {
            return BadRequest(new { message = "參照的原廠、課程群組、上架狀態或職類不存在" });
        }
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] CourseRequest request)
    {
        if (DateRangeError(request) is { } error) return BadRequest(new { message = error });
        try
        {
            return await repo.UpdateAsync(request) ? NoContent() : NotFound();
        }
        catch (SqlException ex) when (ex.Number == 547)
        {
            return BadRequest(new { message = "參照的原廠、課程群組、上架狀態或職類不存在" });
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id)
    {
        try
        {
            return await repo.DeleteAsync(id) ? NoContent() : NotFound();
        }
        catch (SqlException ex) when (ex.Number == 547) // still referenced by child tables (CourseFAQ, ...)
        {
            return Conflict(new { message = "此課程仍被其他資料參照，無法刪除" });
        }
    }

    private static string? DateRangeError(CourseRequest r)
    {
        if (r.ScheduleOn is null || r.ScheduleOff is null) return "上架日期與下架日期為必填";
        if (r.ScheduleOff < r.ScheduleOn) return "下架日期不可早於上架日期";
        return null;
    }
}
