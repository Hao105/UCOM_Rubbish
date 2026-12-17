using System.ComponentModel.DataAnnotations;

namespace CMS.API.Models;

/// <summary>One batch from a Claude Code session. The user is never read from the body (it comes from the JWT).</summary>
public class TokenUsageSubmitRequest
{
    [Required(ErrorMessage = "SessionId is required"), StringLength(100, ErrorMessage = "SessionId must be at most {1} characters")]
    public string SessionId { get; set; } = "";

    [Required(ErrorMessage = "Rows must contain at least one row"), MinLength(1, ErrorMessage = "Rows must contain at least one row")]
    public List<TokenUsageRowRequest> Rows { get; set; } = [];
}
