namespace CMS.API.Models;

/// <summary>One RoleMenuItem row: which AppRole may see which MenuItem.</summary>
public class RoleMenuGrant
{
    public int Pkid { get; set; }

    /// <summary>
    /// RowAudit ActionDesc for a grant or revoke. Must stay the FIRST string property (see RowAuditRules.FirstStringValue).
    /// database/menu.sql writes the same format for seeded grants.
    /// </summary>
    public string ActionDesc => $"{RoleId}: {LabelZh} {LabelEn}";

    public string RoleId { get; set; } = "";
    public int MenuItemId { get; set; }

    /// <summary>Labels of the menu item, joined in for the audit description.</summary>
    public string LabelZh { get; set; } = "";
    public string LabelEn { get; set; } = "";
}
