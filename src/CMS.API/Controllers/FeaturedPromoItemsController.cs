using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/featured-promo-items")]
public class FeaturedPromoItemsController(IFeaturedPromoItemRepository repo) : ControllerBase
{
    [HttpPost("query")]
    public async Task<ActionResult<IEnumerable<FeaturedPromoItem>>> Query([FromBody] FeaturedPromoItemQuery query) =>
        Ok(await repo.QueryAsync(query));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<FeaturedPromoItem>> Get(int id)
    {
        var item = await repo.GetByIdAsync(id);
        return item is null ? NotFound() : Ok(item);
    }

    /// <summary>PromoCode lookup: returns the Promotion2 row so the form can store its pkid.</summary>
    [HttpGet("promotions/{promoCode}")]
    public async Task<ActionResult<PromotionLookup>> FindPromotion(string promoCode)
    {
        if (string.IsNullOrWhiteSpace(promoCode)) return NotFound();
        var promo = await repo.FindPromotionByCodeAsync(promoCode);
        return promo is null ? NotFound() : Ok(promo);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] FeaturedPromoItemRequest request)
    {
        try
        {
            var pkid = await repo.CreateAsync(request);
            return CreatedAtAction(nameof(Get), new { id = pkid }, new { pkid });
        }
        catch (DuplicateFeaturedSlotException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut]
    public async Task<ActionResult> Update([FromBody] FeaturedPromoItemRequest request)
    {
        try
        {
            return await repo.UpdateAsync(request) ? NoContent() : NotFound();
        }
        catch (DuplicateFeaturedSlotException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id) =>
        await repo.DeleteAsync(id) ? NoContent() : NotFound();
}
