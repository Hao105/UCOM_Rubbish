using System.Data;
using CMS.API.Data;
using CMS.API.Models;
using CMS.API.Services;
using Dapper;

namespace CMS.API.Repositories;

public class TokenUsageRepository(IDbConnectionFactory db, IRowAuditWriter audit) : ITokenUsageRepository
{
    private const int LockTimeoutMs = 15_000; // below the 30 s command timeout, so the return code is what reports it

    private const string SelectSessionSql = """
        SELECT SessionId, UserId, UsageDate, Project, Model, LongPrompt,
               InputTokens, CacheWrite5mTokens, CacheWrite1hTokens, CacheReadTokens, OutputTokens, CostUsd
        FROM TokenUsageSession
        WHERE UserId = @UserId AND SessionId = @SessionId
        """;

    private const string SelectSessionRowSql = $"""
        {SelectSessionSql}
          AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model AND LongPrompt = @LongPrompt
        """;

    private const string DeleteSessionSql = """
        DELETE FROM TokenUsageSession
        WHERE UserId = @UserId AND SessionId = @SessionId
          AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model AND LongPrompt = @LongPrompt
        """;

    private const string InsertSessionSql = """
        INSERT INTO TokenUsageSession (SessionId, UserId, UsageDate, Project, Model, LongPrompt,
            InputTokens, CacheWrite5mTokens, CacheWrite1hTokens, CacheReadTokens, OutputTokens, CostUsd)
        VALUES (@SessionId, @UserId, @UsageDate, @Project, @Model, @LongPrompt,
            @InputTokens, @CacheWrite5mTokens, @CacheWrite1hTokens, @CacheReadTokens, @OutputTokens, @CostUsd)
        """;

    private const string SumSql = """
        SELECT COALESCE(SUM(InputTokens + CacheWrite5mTokens + CacheWrite1hTokens + CacheReadTokens), 0) AS TokensIn,
               COALESCE(SUM(CacheWrite5mTokens), 0) AS CacheWrite5mTokens,
               COALESCE(SUM(CacheWrite1hTokens), 0) AS CacheWrite1hTokens,
               COALESCE(SUM(CacheReadTokens), 0) AS CacheReadTokens,
               COALESCE(SUM(OutputTokens), 0) AS TokensOut,
               COALESCE(SUM(CostUsd), 0) AS CostUsd,
               COUNT(*) AS Contributions
        FROM TokenUsageSession
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string SelectDailySql = """
        SELECT UserId, UsageDate, Project, Model, TokensIn, CacheWrite5mTokens, CacheWrite1hTokens, CacheReadTokens, TokensOut, CostUsd
        FROM TokenUsage
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string InsertDailySql = """
        INSERT INTO TokenUsage (UserId, UsageDate, Project, Model, TokensIn, CacheWrite5mTokens, CacheWrite1hTokens, CacheReadTokens, TokensOut, CostUsd)
        VALUES (@UserId, @UsageDate, @Project, @Model, @TokensIn, @CacheWrite5mTokens, @CacheWrite1hTokens, @CacheReadTokens, @TokensOut, @CostUsd)
        """;

    private const string UpdateDailySql = """
        UPDATE TokenUsage
        SET TokensIn = @TokensIn, CacheWrite5mTokens = @CacheWrite5mTokens, CacheWrite1hTokens = @CacheWrite1hTokens,
            CacheReadTokens = @CacheReadTokens, TokensOut = @TokensOut, CostUsd = @CostUsd
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private const string QueryDailySql = """
        SELECT UserId, UsageDate, Project, Model, TokensIn, CacheWrite5mTokens, CacheWrite1hTokens, CacheReadTokens, TokensOut, CostUsd
        FROM TokenUsage
        """;

    private const string DeleteDailySql = """
        DELETE FROM TokenUsage
        WHERE UserId = @UserId AND UsageDate = @UsageDate AND Project = @Project AND Model = @Model
        """;

    private sealed class DailySum
    {
        public long TokensIn { get; set; }
        public long CacheWrite5mTokens { get; set; }
        public long CacheWrite1hTokens { get; set; }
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
        if (!string.IsNullOrWhiteSpace(query.Model)) { where.Add("Model = @Model"); p.Add("Model", query.Model.Trim()); }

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
        await LockUserAsync(conn, tx, userId); // before any read: the sums below must see every earlier submission

        var earlier = (await conn.QueryAsync<TokenUsageSessionRow>(
            SelectSessionSql, new { UserId = userId, SessionId = sessionId }, tx)).ToList();

        foreach (var old in earlier)
        {
            EnsureOneRow(await conn.ExecuteAsync(DeleteSessionSql, old, tx), "delete", "TokenUsageSession");
            await audit.LogDeleteAsync(conn, tx, "TokenUsageSession", old);
        }

        foreach (var row in rows)
        {
            await conn.ExecuteAsync(InsertSessionSql, row, tx);
            var inserted = await conn.QuerySingleAsync<TokenUsageSessionRow>(SelectSessionRowSql, row, tx);
            await audit.LogInsertAsync(conn, tx, "TokenUsageSession", inserted);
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
                    EnsureOneRow(await conn.ExecuteAsync(DeleteDailySql, key, tx), "delete", "TokenUsage");
                    await audit.LogDeleteAsync(conn, tx, "TokenUsage", before);
                }
                continue;
            }

            var rollup = new TokenUsageDailyRow
            {
                UserId = u, UsageDate = usageDate, Project = project, Model = model,
                TokensIn = sum.TokensIn, CacheWrite5mTokens = sum.CacheWrite5mTokens, CacheWrite1hTokens = sum.CacheWrite1hTokens,
                CacheReadTokens = sum.CacheReadTokens, TokensOut = sum.TokensOut, CostUsd = sum.CostUsd,
            };

            if (before is null)
            {
                await conn.ExecuteAsync(InsertDailySql, rollup, tx);
                var after = await conn.QuerySingleAsync<TokenUsageDailyRow>(SelectDailySql, key, tx);
                await audit.LogInsertAsync(conn, tx, "TokenUsage", after);
            }
            else
            {
                EnsureOneRow(await conn.ExecuteAsync(UpdateDailySql, rollup, tx), "update", "TokenUsage");
                var after = await conn.QuerySingleAsync<TokenUsageDailyRow>(SelectDailySql, key, tx);
                await audit.LogUpdateAsync(conn, tx, "TokenUsage", before, after);
            }
        }

        tx.Commit();
    }

    /// <summary>
    /// Makes submissions by one user run one at a time. Held until the transaction ends. Under READ_COMMITTED_SNAPSHOT
    /// readers do not block on writers, so row locks alone would let two submissions each miss the other's rows.
    /// </summary>
    private static async Task LockUserAsync(IDbConnection conn, IDbTransaction tx, string userId)
    {
        var p = new DynamicParameters();
        // The resource name is compared case-sensitively, unlike UserId in the tables. 255 characters at most.
        p.Add("Resource", $"TokenUsage:{userId.ToUpperInvariant()}", DbType.String, size: 255);
        p.Add("LockMode", "Exclusive");
        p.Add("LockOwner", "Transaction");
        p.Add("LockTimeout", LockTimeoutMs);
        p.Add("Result", dbType: DbType.Int32, direction: ParameterDirection.ReturnValue);
        await conn.ExecuteAsync("sp_getapplock", p, tx, commandType: CommandType.StoredProcedure);

        var result = p.Get<int>("Result"); // 0 or 1: granted; negative: timeout, cancelled, deadlock victim or error
        if (result < 0) throw new InvalidOperationException($"sp_getapplock for a token usage submission failed with code {result}.");
    }

    /// <summary>The row was read under the user lock, so touching no row means the rollup can no longer be trusted: roll back.</summary>
    private static void EnsureOneRow(int affected, string action, string table)
    {
        if (affected != 1) throw new InvalidOperationException($"Expected to {action} one {table} row but affected {affected}.");
    }
}
