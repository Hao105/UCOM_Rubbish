namespace CMS.API.Models;

/// <summary>Response model for PublishStatus (上架狀態). Simple lookup table; pkid is caller-assigned.</summary>
public class PublishStatus
{
    public int Pkid { get; set; }
    public string Description { get; set; } = "";
    public bool IsDraft { get; set; }
    public bool IsPublished { get; set; }
    public bool IsDiscontinued { get; set; }
}
