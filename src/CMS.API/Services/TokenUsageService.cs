using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Services;

public abstract record TokenUsageSubmitResult;

/// <summary>The batch was stored.</summary>
public sealed record TokenUsageSubmitted(int RowsStored, decimal TotalCostUsd) : TokenUsageSubmitResult;

/// <summary>The batch breaks a validation rule. Nothing is stored.</summary>
public sealed record TokenUsageInvalid(string Message) : TokenUsageSubmitResult;

/// <summary>A row's model has no price effective on its usage date.</summary>
public sealed record TokenUsagePriceNotFound(string Model, DateOnly UsageDate) : TokenUsageSubmitResult;

/// <summary>Prices a submitted batch and stores it. The user comes from the caller (the JWT claim), never the body.</summary>
public class TokenUsageService(ModelPriceLookup prices, ITokenUsageRepository repo, TimeProvider clock)
{
    public Task<IEnumerable<TokenUsageDailyRow>> QueryDailyAsync(TokenUsageDailyQuery query) => repo.QueryDailyAsync(query);

    public async Task<TokenUsageSubmitResult> SubmitAsync(string userId, TokenUsageSubmitRequest request)
    {
        var today = TokenUsageRules.TaipeiDate(clock.GetUtcNow());
        var violation = TokenUsageRules.FirstViolation(request, today);
        if (violation is not null)
            return new TokenUsageInvalid(violation);

        var rows = new List<TokenUsageSessionRow>();
        foreach (var row in request.Rows)
        {
            var lookup = await prices.FindAsync(row.Model, row.UsageDate);
            if (lookup is not ModelPriceFound found)
                return new TokenUsagePriceNotFound(row.Model, row.UsageDate);

            rows.Add(new TokenUsageSessionRow
            {
                SessionId = request.SessionId,
                UserId = userId,
                UsageDate = row.UsageDate,
                Project = row.Project,
                Model = row.Model,
                InputTokens = row.InputTokens,
                CacheWriteTokens = row.CacheWriteTokens,
                CacheReadTokens = row.CacheReadTokens,
                OutputTokens = row.OutputTokens,
                CostUsd = TokenUsageRules.CostUsd(row, found.Price),
            });
        }

        await repo.ReplaceSessionAsync(userId, request.SessionId, rows);
        return new TokenUsageSubmitted(rows.Count, rows.Sum(r => r.CostUsd));
    }
}
