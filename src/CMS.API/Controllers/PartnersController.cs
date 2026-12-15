using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/partners")]
public class PartnersController(IPartnerRepository repo) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Partner>>> GetAll() =>
        Ok(await repo.GetAllAsync());

    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<Partner>>> Query([FromBody] PartnerQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id}")]
    public async Task<ActionResult<Partner>> Get(short id)
    {
        var partner = await repo.GetByIdAsync(id);
        return partner is null ? NotFound() : Ok(partner);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] PartnerRequest request)
    {
        var pkid = await repo.CreateAsync(request);
        return CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid });
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] PartnerRequest request) =>
        await repo.UpdateAsync(request) ? NoContent() : NotFound();

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(short id)
    {
        return await repo.DeleteAsync(id) switch
        {
            PartnerDeleteResult.Deleted => NoContent(),
            PartnerDeleteResult.InUse => Conflict(new { message = "此合作廠商已被課程、認證、促銷活動或課程群組對應使用，無法刪除" }),
            _ => NotFound(),
        };
    }
}
