using System.Security.Claims;
using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CMS.API.Controllers;

[ApiController]
[Route("api/token-usage")]
public class TokenUsageController(TokenUsageService usage, ITokenUsageRepository repo) : ControllerBase
{
    /// <summary>Stores one session batch for the signed-in user. The user is the JWT's userId, never the body.</summary>
    [HttpPost]
    public async Task<ActionResult<TokenUsageSubmitResponse>> Submit([FromBody] TokenUsageSubmitRequest request)
    {
        var userId = User.FindFirstValue(AuthClaims.UserId);
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var result = await usage.SubmitAsync(userId, request);
        if (result is TokenUsageSubmitted stored)
            return Ok(new TokenUsageSubmitResponse { RowsStored = stored.RowsStored, TotalCostUsd = stored.TotalCostUsd });
        if (result is TokenUsageInvalid invalid)
            return BadRequest(new { message = invalid.Message });
        if (result is TokenUsagePriceNotFound missing)
            return BadRequest(new { message = $"no price for model {missing.Model} effective on {missing.UsageDate:yyyy-MM-dd}" });
        // Not reachable with the current result types. Throwing sends it to ExceptionHandlingMiddleware (generic 500).
        throw new InvalidOperationException($"Unhandled token usage submit result {result.GetType().Name}.");
    }

    /// <summary>Admin only: daily rollup rows filtered by user, usage date range (inclusive), project and model.</summary>
    [HttpPost("query")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IEnumerable<TokenUsageDailyRow>>> Query([FromBody] TokenUsageDailyQuery query) =>
        Ok(await repo.QueryDailyAsync(query));
}
