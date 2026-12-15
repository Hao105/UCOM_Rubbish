namespace CMS.API.Models;

/// <summary>Search DTO for PublishStatus.</summary>
public class PublishStatusQuery
{
    /// <summary>LIKE on Description.</summary>
    public string? Keyword { get; set; }

    /// <summary>Tri-state: null = no filter.</summary>
    public bool? IsDraft { get; set; }
    public bool? IsPublished { get; set; }
    public bool? IsDiscontinued { get; set; }
}
