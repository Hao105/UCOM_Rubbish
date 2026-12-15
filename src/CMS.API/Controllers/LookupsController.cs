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

    [HttpGet("app-roles")]
    public async Task<ActionResult<IEnumerable<RoleLookup>>> AppRoles() =>
        Ok(await repo.GetAppRolesAsync());

    [HttpGet("publish-statuses")]
    public async Task<ActionResult<IEnumerable<PublishStatusLookup>>> PublishStatuses() =>
        Ok(await repo.GetPublishStatusesAsync());
}
