using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/lookups")]
public class LookupsController(ILookupRepository repo) : ControllerBase
{
    [HttpGet("app-users")]
    public async Task<ActionResult<IEnumerable<UserLookup>>> AppUsers() =>
        Ok(await repo.GetAppUsersAsync());

    [HttpGet("publish-statuses")]
    public async Task<ActionResult<IEnumerable<LookupItem>>> PublishStatuses() =>
        Ok(await repo.GetPublishStatusesAsync());

    [HttpGet("partners")]
    public async Task<ActionResult<IEnumerable<LookupItem>>> Partners() =>
        Ok(await repo.GetPartnersAsync());

    [HttpGet("course-groups")]
    public async Task<ActionResult<IEnumerable<LookupItem>>> CourseGroups() =>
        Ok(await repo.GetCourseGroupsAsync());

    [HttpGet("job-categories")]
    public async Task<ActionResult<IEnumerable<LookupItem>>> JobCategories() =>
        Ok(await repo.GetJobCategoriesAsync());

    [HttpGet("courses")]
    public async Task<ActionResult<IEnumerable<CourseLookup>>> Courses() =>
        Ok(await repo.GetCoursesAsync());

    [HttpGet("training-centers")]
    public async Task<ActionResult<IEnumerable<TrainingCenterLookup>>> TrainingCenters() =>
        Ok(await repo.GetTrainingCentersAsync());
}
