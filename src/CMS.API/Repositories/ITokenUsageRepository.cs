using CMS.API.Models;

namespace CMS.API.Repositories;

public interface ITokenUsageRepository
{
    /// <summary>
    /// Stores the priced session rows and recomputes the affected daily rollup rows, in one transaction,
    /// writing a RowAudit entry for every insert and update.
    /// </summary>
    Task SaveBatchAsync(IReadOnlyList<TokenUsageSessionRow> rows);
}
