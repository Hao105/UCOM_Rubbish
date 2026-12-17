using CMS.API.Models;
using CMS.API.Services;

namespace CMS.API.Tests;

public class RowAuditCompositeKeyTests
{
    [Fact]
    public void PrimaryKeyValue_ForACompositeKeyEntity_IsItsAuditKey()
    {
        var row = new TokenUsageDailyRow { UserId = "alice", UsageDate = new DateOnly(2026, 6, 1), Project = "cms", Model = "claude-sonnet-4" };

        Assert.Equal("alice|2026-06-01|cms|claude-sonnet-4", RowAuditRules.PrimaryKeyValue(row));
    }
}
