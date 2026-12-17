namespace CMS.API.Models;

/// <summary>For entities with a composite key (no Pkid). RowAuditRules uses this text as PrimaryKeyValues,
/// shortened with a hash when it does not fit the column.</summary>
public interface IRowAuditKey
{
    string AuditKey();
}
