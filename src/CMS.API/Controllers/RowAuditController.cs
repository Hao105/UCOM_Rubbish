using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/rowaudit")]
public class RowAuditController(IRowAuditRepository repo) : ControllerBase
{
    /// <summary>History of one record, newest first. Example: GET /api/rowaudit?tableName=Course&amp;pkid=123</summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<RowAuditItem>>> GetHistory([FromQuery] string tableName, [FromQuery] int pkid)
    {
        if (string.IsNullOrWhiteSpace(tableName)) return BadRequest(new { message = "tableName is required." });
        return Ok(await repo.GetHistoryAsync(tableName.Trim(), pkid.ToString()));
    }
}
