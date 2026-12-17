using CMS.API.Models;

namespace CMS.API.Repositories;

public interface ITokenUsageRepository
{
    /// <summary>
    /// Replaces one session's contribution in one transaction: deletes that user's earlier rows for the session,
    /// inserts the new rows, then recomputes every affected daily row. Writes a RowAudit entry for every insert,
    /// update and delete. A failure rolls back the whole replacement.
    /// </summary>
    Task ReplaceSessionAsync(string userId, string sessionId, IReadOnlyList<TokenUsageSessionRow> rows);
}
