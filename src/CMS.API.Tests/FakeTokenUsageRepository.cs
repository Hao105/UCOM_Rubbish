using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;

namespace CMS.API.Tests;

/// <summary>
/// In-memory ITokenUsageRepository. Mirrors the SQL: stores session rows, then recomputes each affected
/// daily row as the sum of all session rows with the same user, date, project and model.
/// </summary>
public class FakeTokenUsageRepository(IRowAuditWriter audit) : ITokenUsageRepository
{
    public List<TokenUsageSessionRow> Sessions { get; } = [];
    public List<TokenUsageDailyRow> Daily { get; } = [];

    public async Task SaveBatchAsync(IReadOnlyList<TokenUsageSessionRow> rows)
    {
        foreach (var row in rows)
        {
            Sessions.Add(row);
            await audit.LogInsertAsync(null!, null, "TokenUsageSession", row);
        }

        var keys = rows.Select(r => (r.UserId, r.UsageDate, r.Project, r.Model)).Distinct();
        foreach (var (userId, date, project, model) in keys)
        {
            var group = Sessions.Where(s => s.UserId == userId && s.UsageDate == date && s.Project == project && s.Model == model).ToList();
            var after = new TokenUsageDailyRow
            {
                UserId = userId, UsageDate = date, Project = project, Model = model,
                TokensIn = group.Sum(s => s.InputTokens + s.CacheWriteTokens + s.CacheReadTokens),
                CacheWriteTokens = group.Sum(s => s.CacheWriteTokens),
                CacheReadTokens = group.Sum(s => s.CacheReadTokens),
                TokensOut = group.Sum(s => s.OutputTokens),
                CostUsd = group.Sum(s => s.CostUsd),
            };
            var existing = Daily.FirstOrDefault(d => d.AuditKey() == after.AuditKey());
            if (existing is null)
            {
                Daily.Add(after);
                await audit.LogInsertAsync(null!, null, "TokenUsage", after);
            }
            else
            {
                await audit.LogUpdateAsync(null!, null, "TokenUsage", existing, after);
                Daily[Daily.IndexOf(existing)] = after;
            }
        }
    }
}
