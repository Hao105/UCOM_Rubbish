using CMS.API.Models;
using CMS.API.Repositories;

namespace CMS.API.Tests;

/// <summary>In-memory IRowAuditRepository. Filters by table + pkid and sorts newest first, like the SQL does.</summary>
public class FakeRowAuditRepository : IRowAuditRepository
{
    public List<(string TableName, string Pkid, RowAuditItem Item)> Rows { get; } = [];

    public Task<IEnumerable<RowAuditItem>> GetHistoryAsync(string tableName, string pkid) =>
        Task.FromResult<IEnumerable<RowAuditItem>>(
            Rows.Where(r => r.TableName == tableName && r.Pkid == pkid)
                .OrderByDescending(r => r.Item.DateTime)
                .Select(r => r.Item)
                .ToList());
}
