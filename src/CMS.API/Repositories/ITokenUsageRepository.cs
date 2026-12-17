using CMS.API.Models;

namespace CMS.API.Repositories;

public interface ITokenUsageRepository
{
    /// <summary>
    /// Replaces one session's contribution in one transaction: deletes that user's earlier rows for the session,
    /// inserts the new rows, then recomputes every affected daily row. Writes a RowAudit entry for every insert,
    /// update and delete. A failure rolls back the whole replacement. Submissions by the same user run one at a time.
    /// </summary>
    Task ReplaceSessionAsync(string userId, string sessionId, IReadOnlyList<TokenUsageSessionRow> rows);

    /// <summary>Daily rollup rows matching the filters that are set. Unset filters are not applied.</summary>
    Task<IEnumerable<TokenUsageDailyRow>> QueryDailyAsync(TokenUsageDailyQuery query);
}
