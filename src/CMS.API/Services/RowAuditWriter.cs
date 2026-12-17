using System.Data;
using Dapper;

namespace CMS.API.Services;

/// <summary>
/// Writes one RowAudit row per Insert / Update / Delete of any business table.
/// Repositories pass their own connection and transaction, so an audit row is committed or rolled back
/// together with the change it describes.
/// </summary>
public interface IRowAuditWriter
{
    Task LogInsertAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity);
    Task LogUpdateAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object before, object after);
    Task LogDeleteAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity);
}

public class RowAuditWriter(IHttpContextAccessor httpContextAccessor) : IRowAuditWriter
{
    private const string InsertSql = """
        INSERT INTO RowAudit (TableName, UserName, PrimaryKeyValues, ActionType, ActionDesc, [DateTime])
        VALUES (@TableName, @UserName, @PrimaryKeyValues, @ActionType, @ActionDesc, @DateTime)
        """;

    public Task LogInsertAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity) =>
        WriteAsync(conn, tx, tableName, "Insert", entity, RowAuditRules.FirstStringValue(entity));

    public Task LogDeleteAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object entity) =>
        WriteAsync(conn, tx, tableName, "Delete", entity, RowAuditRules.FirstStringValue(entity));

    /// <summary>Writes nothing when no property changed.</summary>
    public Task LogUpdateAsync(IDbConnection conn, IDbTransaction? tx, string tableName, object before, object after)
    {
        var changed = RowAuditRules.ChangedColumns(before, after);
        return changed.Length == 0
            ? Task.CompletedTask
            : WriteAsync(conn, tx, tableName, "Update", after, changed);
    }

    private Task WriteAsync(IDbConnection conn, IDbTransaction? tx, string tableName, string actionType, object entity, string actionDesc) =>
        conn.ExecuteAsync(InsertSql, new
        {
            TableName = RowAuditRules.Truncate(tableName, 50),
            UserName = RowAuditRules.ResolveUserName(httpContextAccessor.HttpContext?.User),
            PrimaryKeyValues = RowAuditRules.Truncate(RowAuditRules.PrimaryKeyValue(entity), RowAuditRules.MaxPrimaryKeyLength),
            ActionType = actionType,
            ActionDesc = RowAuditRules.Truncate(actionDesc, RowAuditRules.MaxActionDescLength),
            DateTime = DateTime.Now,
        }, tx);
}
