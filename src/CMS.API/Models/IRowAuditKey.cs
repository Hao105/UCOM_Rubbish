namespace CMS.API.Models;

/// <summary>For entities with a composite key (no Pkid). RowAuditRules uses this text as PrimaryKeyValues.</summary>
public interface IRowAuditKey
{
    string AuditKey();
}
