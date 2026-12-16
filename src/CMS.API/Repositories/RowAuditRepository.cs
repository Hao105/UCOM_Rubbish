using CMS.API.Data;
using CMS.API.Models;
using Dapper;

namespace CMS.API.Repositories;

public class RowAuditRepository(IDbConnectionFactory db) : IRowAuditRepository
{
    private const string HistorySql = """
        SELECT [DateTime], UserName, ActionType, ActionDesc
        FROM RowAudit
        WHERE TableName = @tableName AND PrimaryKeyValues = @pkid
        ORDER BY [DateTime] DESC, pkid DESC
        """;

    public async Task<IEnumerable<RowAuditItem>> GetHistoryAsync(string tableName, string pkid)
    {
        using var conn = db.Create();
        return await conn.QueryAsync<RowAuditItem>(HistorySql, new { tableName, pkid });
    }
}
