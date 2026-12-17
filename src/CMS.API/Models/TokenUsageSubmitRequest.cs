namespace CMS.API.Models;

/// <summary>One batch from a Claude Code session. The user is never read from the body (it comes from the JWT).</summary>
public class TokenUsageSubmitRequest
{
    public string SessionId { get; set; } = "";
    public List<TokenUsageRowRequest> Rows { get; set; } = [];
}
