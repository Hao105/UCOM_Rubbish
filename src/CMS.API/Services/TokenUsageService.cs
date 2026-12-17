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

        var sessionId = request.SessionId.Trim();
        var rows = new List<TokenUsageSessionRow>();
        foreach (var row in request.Rows)
        {
            var usageDate = row.UsageDate!.Value;
            var model = row.Model.Trim();
            var lookup = await prices.FindAsync(model, usageDate, row.LongPrompt);
            if (lookup is not ModelPriceFound found)
                return new TokenUsagePriceNotFound(model, usageDate);

            rows.Add(new TokenUsageSessionRow
            {
                SessionId = sessionId,
                UserId = userId,
                UsageDate = usageDate,
                Project = row.Project.Trim(),
                Model = model,
                LongPrompt = row.LongPrompt,
                InputTokens = row.InputTokens,
                CacheWrite5mTokens = row.CacheWrite5mTokens,
                CacheWrite1hTokens = row.CacheWrite1hTokens,
                CacheReadTokens = row.CacheReadTokens,
                OutputTokens = row.OutputTokens,
                CostUsd = TokenUsageRules.CostUsd(row, found.Price),
            });
        }

        await repo.ReplaceSessionAsync(userId, sessionId, rows);
        return new TokenUsageSubmitted(rows.Count, rows.Sum(r => r.CostUsd));
    }
}
