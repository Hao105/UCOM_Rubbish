namespace CMS.API.Models;

/// <summary>Response model for CourseGroup (課程群組).</summary>
public class CourseGroup
{
    public short Pkid { get; set; }
    public string Description { get; set; } = "";
}

/// <summary>Slim lookup item for FK dropdowns.</summary>
public class CourseGroupLookup
{
    public short Pkid { get; set; }
    public string Description { get; set; } = "";
}
