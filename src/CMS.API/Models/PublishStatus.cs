namespace CMS.API.Models;

/// <summary>Response model for PublishStatus (發布狀態).</summary>
public class PublishStatus
{
    public byte Pkid { get; set; }
    public string Description { get; set; } = "";
    public bool IsDraft { get; set; }
    public bool IsPublished { get; set; }
    public bool IsDiscontinued { get; set; }
}

/// <summary>Slim lookup item for FK dropdowns.</summary>
public class PublishStatusLookup
{
    public byte Pkid { get; set; }
    public string Description { get; set; } = "";
}
