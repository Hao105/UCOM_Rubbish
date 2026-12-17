using CMS.API.Models;
using CMS.API.Repositories;
using CMS.API.Services;

namespace CMS.API.Tests;

/// <summary>
/// In-memory ITokenUsageRepository. Mirrors the SQL: deletes the session's earlier rows, inserts the new ones,
/// then recomputes each affected daily row as the sum of all session rows with the same user, date, project and model.
/// Works on copies and publishes them only on success, so a failure leaves the stored state untouched (one transaction).
/// </summary>
public class FakeTokenUsageRepository(IRowAuditWriter audit) : ITokenUsageRepository
{
    public List<TokenUsageSessionRow> Sessions { get; } = [];
    public List<TokenUsageDailyRow> Daily { get; } = [];

    public async Task ReplaceSessionAsync(string userId, string sessionId, IReadOnlyList<TokenUsageSessionRow> rows)
    {
        var sessions = new List<TokenUsageSessionRow>(Sessions);
        var daily = new List<TokenUsageDailyRow>(Daily);

        var earlier = sessions.Where(s => s.UserId == userId && s.SessionId == sessionId).ToList();
        foreach (var old in earlier)
        {
            sessions.Remove(old);
            await audit.LogDeleteAsync(null!, null, "TokenUsageSession", old);
        }

        foreach (var row in rows)
        {
            // Mirrors the SQL primary key (UserId, SessionId, UsageDate, Project, Model, LongPrompt): a duplicate is a failed write.
            if (sessions.Any(s => s.SessionId == row.SessionId && s.LongPrompt == row.LongPrompt && Key(s) == Key(row)))
                throw new InvalidOperationException("Violation of PRIMARY KEY constraint on TokenUsageSession.");
            sessions.Add(row);
            await audit.LogInsertAsync(null!, null, "TokenUsageSession", row);
        }

        var keys = earlier.Select(Key).Concat(rows.Select(Key)).Distinct();
        foreach (var (u, date, project, model) in keys)
        {
            var group = sessions.Where(s => s.UserId == u && s.UsageDate == date && s.Project == project && s.Model == model).ToList();
            var existing = daily.FirstOrDefault(d => d.UserId == u && d.UsageDate == date && d.Project == project && d.Model == model);

            if (group.Count == 0)
            {
                if (existing is not null)
                {
                    daily.Remove(existing);
                    await audit.LogDeleteAsync(null!, null, "TokenUsage", existing);
                }
                continue;
            }

            var after = new TokenUsageDailyRow
            {
                UserId = u, UsageDate = date, Project = project, Model = model,
                TokensIn = group.Sum(s => s.InputTokens + s.CacheWrite5mTokens + s.CacheWrite1hTokens + s.CacheReadTokens),
                CacheWrite5mTokens = group.Sum(s => s.CacheWrite5mTokens),
                CacheWrite1hTokens = group.Sum(s => s.CacheWrite1hTokens),
                CacheReadTokens = group.Sum(s => s.CacheReadTokens),
                TokensOut = group.Sum(s => s.OutputTokens),
                CostUsd = group.Sum(s => s.CostUsd),
            };
            if (existing is null)
            {
                daily.Add(after);
                await audit.LogInsertAsync(null!, null, "TokenUsage", after);
            }
            else
            {
                await audit.LogUpdateAsync(null!, null, "TokenUsage", existing, after);
                daily[daily.IndexOf(existing)] = after;
            }
        }

        Sessions.Clear();
        Sessions.AddRange(sessions);
        Daily.Clear();
        Daily.AddRange(daily);
    }

    private static (string UserId, DateOnly UsageDate, string Project, string Model) Key(TokenUsageSessionRow r) =>
        (r.UserId, r.UsageDate, r.Project, r.Model);

    public Task<IEnumerable<TokenUsageDailyRow>> QueryDailyAsync(TokenUsageDailyQuery query)
    {
        IEnumerable<TokenUsageDailyRow> rows = Daily;
        if (!string.IsNullOrWhiteSpace(query.UserId)) rows = rows.Where(r => r.UserId == query.UserId.Trim());
        if (query.UsageDateFrom is { } from) rows = rows.Where(r => r.UsageDate >= from);
        if (query.UsageDateTo is { } to) rows = rows.Where(r => r.UsageDate <= to);
        if (!string.IsNullOrWhiteSpace(query.Project)) rows = rows.Where(r => r.Project == query.Project.Trim());
        if (!string.IsNullOrWhiteSpace(query.Model)) rows = rows.Where(r => r.Model == query.Model.Trim());
        return Task.FromResult<IEnumerable<TokenUsageDailyRow>>(rows.OrderBy(r => r.UsageDate).ThenBy(r => r.UserId).ThenBy(r => r.Project).ThenBy(r => r.Model).ToList());
    }
}
