using System.Data;
using CMS.API.Services;

namespace CMS.API.Tests;

/// <summary>In-memory IRowAuditWriter: records each Insert / Update / Delete instead of writing SQL.</summary>
public class FakeRowAuditWriter : IRowAuditWriter
{
    public List<(string Action, string Table, object Entity)> Entries { get; } = [];

    /// <summary>When set, writing an audit row for this table fails, as a failing SQL write inside the transaction would.</summary>
    public string? FailOnTable { get; set; }

    private void ThrowIfFailing(string tableName)
    {
        if (tableName == FailOnTable) throw new InvalidOperationException($"Injected audit failure on {tableName}.");
    }

    public Task LogInsertAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity)
    {
        ThrowIfFailing(tableName);
        Entries.Add(("Insert", tableName, entity));
        return Task.CompletedTask;
    }

    public Task LogUpdateAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object before, object after)
    {
        ThrowIfFailing(tableName);
        if (RowAuditRules.ChangedColumns(before, after).Length > 0)
            Entries.Add(("Update", tableName, after));
        return Task.CompletedTask;
    }

    public Task LogDeleteAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity)
    {
        ThrowIfFailing(tableName);
        Entries.Add(("Delete", tableName, entity));
        return Task.CompletedTask;
    }
}
