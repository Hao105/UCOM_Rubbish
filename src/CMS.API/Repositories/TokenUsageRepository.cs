using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;

namespace CMS.API.Repositories;

public class TokenUsageRepository(IDbConnectionFactory db, IRowAuditWriter audit) : ITokenUsageRepository
{
    private const string SelectSessionSql = """
        SELECT SessionId, UserId, UsageDate, Project, Model,
               InputTokens, CacheWriteTokens, CacheReadTokens, OutputTokens, CostUsd
        FROM TokenUsageSession
        WHERE UserId = @UserId AND SessionId = @SessionId
        """;

    private const string DeleteSessionSql = """
        DELETE FROM TokenUsageSession
        WHERE SessionId = @SessionId AND UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string InsertSessionSql = """
        INSERT INTO TokenUsageSession (SessionId, UserId, UsageDate, Project, Model,
            InputTokens, CacheWriteTokens, CacheReadTokens, OutputTokens, CostUsd)
        VALUES (@SessionId, @UserId, @UsageDate, @Project, @Model,
            @InputTokens, @CacheWriteTokens, @CacheReadTokens, @OutputTokens, @CostUsd)
        """;

    private const string SumSql = """
        SELECT COALESCE(SUM(InputTokens + CacheWriteTokens + CacheReadTokens), 0) AS TokensIn,
               COALESCE(SUM(CacheWriteTokens), 0) AS CacheWriteTokens,
               COALESCE(SUM(CacheReadTokens), 0) AS CacheReadTokens,
               COALESCE(SUM(OutputTokens), 0) AS TokensOut,
               COALESCE(SUM(CostUsd), 0) AS CostUsd,
               COUNT(*) AS Contributions
        FROM TokenUsageSession
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string SelectDailySql = """
        SELECT UserId, UsageDate, Project, Model, TokensIn, CacheWriteTokens, CacheReadTokens, TokensOut, CostUsd
        FROM TokenUsage
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string InsertDailySql = """
        INSERT INTO TokenUsage (UserId, UsageDate, Project, Model, TokensIn, CacheWriteTokens, CacheReadTokens, TokensOut, CostUsd)
        VALUES (@UserId, @UsageDate, @Project, @Model, @TokensIn, @CacheWriteTokens, @CacheReadTokens, @TokensOut, @CostUsd)
        """;

    private const string UpdateDailySql = """
        UPDATE TokenUsage
        SET TokensIn = @TokensIn, CacheWriteTokens = @CacheWriteTokens, CacheReadTokens = @CacheReadTokens,
            TokensOut = @TokensOut, CostUsd = @CostUsd
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string QueryDailySql = """
        SELECT UserId, UsageDate, Project, Model, TokensIn, CacheWriteTokens, CacheReadTokens, TokensOut, CostUsd
        FROM TokenUsage
        """;

    private const string DeleteDailySql = """
        DELETE FROM TokenUsage
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private sealed class DailySum
    {
        public long TokensIn { get; set; }
        public long CacheWriteTokens { get; set; }
        public long CacheReadTokens { get; set; }
        public long TokensOut { get; set; }
        public decimal CostUsd { get; set; }
        public int Contributions { get; set; }
    }

    public async Task<IEnumerable<TokenUsageDailyRow>> QueryDailyAsync(TokenUsageDailyQuery query)
    {
        var where = new List<string>();
        var p = new DynamicParameters();
        if (!string.IsNullOrWhiteSpace(query.UserId)) { where.Add("UserId = @UserId"); p.Add("UserId", query.UserId.Trim()); }
        if (query.UsageDateFrom is { } from) { where.Add("UsageDate >= @UsageDateFrom"); p.Add("UsageDateFrom", from); }
        if (query.UsageDateTo is { } to) { where.Add("UsageDate <= @UsageDateTo"); p.Add("UsageDateTo", to); }
        if (!string.IsNullOrWhiteSpace(query.Project)) { where.Add("Project = @Project"); p.Add("Project", query.Project.Trim()); }

        var sql = QueryDailySql;
        if (where.Count > 0) sql += " WHERE " + string.Join(" AND ", where);
        sql += " ORDER BY UsageDate, UserId, Project, Model";

        using var conn = db.Create();
        return await conn.QueryAsync<TokenUsageDailyRow>(sql, p);
    }

    public async Task ReplaceSessionAsync(string userId, string sessionId, IReadOnlyList<TokenUsageSessionRow> rows)
    {
        using var conn = db.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();

        var earlier = (await conn.QueryAsync<TokenUsageSessionRow>(
            SelectSessionSql, new { UserId = userId, SessionId = sessionId }, tx)).ToList();

        foreach (var old in earlier)
        {
            await conn.ExecuteAsync(DeleteSessionSql, old, tx);
            await audit.LogDeleteAsync(conn, tx, "TokenUsageSession", old);
        }

        foreach (var row in rows)
        {
            await conn.ExecuteAsync(InsertSessionSql, row, tx);
            await audit.LogInsertAsync(conn, tx, "TokenUsageSession", row);
        }

        var keys = earlier.Concat(rows).Select(r => (r.UserId, r.UsageDate, r.Project, r.Model)).Distinct();
        foreach (var (u, usageDate, project, model) in keys)
        {
            var key = new { UserId = u, UsageDate = usageDate, Project = project, Model = model };
            var sum = await conn.QuerySingleAsync<DailySum>(SumSql, key, tx);
            var before = await conn.QuerySingleOrDefaultAsync<TokenUsageDailyRow>(SelectDailySql, key, tx);

            if (sum.Contributions == 0)
            {
                if (before is not null)
                {
                    await conn.ExecuteAsync(DeleteDailySql, key, tx);
                    await audit.LogDeleteAsync(conn, tx, "TokenUsage", before);
                }
                continue;
            }

            var after = new TokenUsageDailyRow
            {
                UserId = u, UsageDate = usageDate, Project = project, Model = model,
                TokensIn = sum.TokensIn, CacheWriteTokens = sum.CacheWriteTokens, CacheReadTokens = sum.CacheReadTokens,
                TokensOut = sum.TokensOut, CostUsd = sum.CostUsd,
            };

            if (before is null)
            {
                await conn.ExecuteAsync(InsertDailySql, after, tx);
                await audit.LogInsertAsync(conn, tx, "TokenUsage", after);
            }
            else
            {
                await conn.ExecuteAsync(UpdateDailySql, after, tx);
                await audit.LogUpdateAsync(conn, tx, "TokenUsage", before, after);
            }
        }

        tx.Commit();
    }
}
