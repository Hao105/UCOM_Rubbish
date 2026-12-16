namespace CMS.API.Models;

/// <summary>One change in a record's audit history (GET /api/rowaudit). Newest first.</summary>
public class RowAuditItem
{
    public DateTime DateTime { get; set; }
    public string UserName { get; set; } = "";
    public string ActionType { get; set; } = "";
    public string? ActionDesc { get; set; }
}
