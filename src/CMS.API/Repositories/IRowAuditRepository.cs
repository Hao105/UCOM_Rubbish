using CMS.API.Models;

namespace CMS.API.Repositories;

public interface IRowAuditRepository
{
    /// <summary>Audit rows for one record, newest first.</summary>
    Task<IEnumerable<RowAuditItem>> GetHistoryAsync(string tableName, string pkid);
}
