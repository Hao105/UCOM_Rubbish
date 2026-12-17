using System.Data;
using CMS.API.Services;

namespace CMS.API.Tests;

/// <summary>In-memory IRowAuditWriter: records each Insert / Update instead of writing SQL.</summary>
public class FakeRowAuditWriter : IRowAuditWriter
{
    public List<(string Action, string Table, object Entity)> Entries { get; } = [];

    public Task LogInsertAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity)
    {
        Entries.Add(("Insert", tableName, entity));
        return Task.CompletedTask;
    }

    public Task LogUpdateAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object before, object after)
    {
        if (RowAuditRules.ChangedColumns(before, after).Length > 0)
            Entries.Add(("Update", tableName, after));
        return Task.CompletedTask;
    }

    public Task LogDeleteAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity)
    {
        Entries.Add(("Delete", tableName, entity));
        return Task.CompletedTask;
    }
}
