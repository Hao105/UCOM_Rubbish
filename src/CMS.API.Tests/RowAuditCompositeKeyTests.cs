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

    [Fact]
    public void PrimaryKeyValue_ForASessionRow_IncludesTheUser_AndEndsWithTheLongPromptBit()
    {
        var row = new TokenUsageSessionRow { UserId = "alice", SessionId = "s1", UsageDate = new DateOnly(2026, 6, 1), Project = "cms", Model = "claude-sonnet-4" };

        Assert.Equal("alice|s1|2026-06-01|cms|claude-sonnet-4|0", RowAuditRules.PrimaryKeyValue(row));
        row.LongPrompt = true;
        Assert.Equal("alice|s1|2026-06-01|cms|claude-sonnet-4|1", RowAuditRules.PrimaryKeyValue(row));
    }

    [Fact]
    public void LongCompositeKeys_FitTheColumn_AndStayDistinct_WhenOnlyTheTailDiffers()
    {
        static TokenUsageDailyRow Row(string model) =>
            new() { UserId = "alice", UsageDate = new DateOnly(2026, 6, 1), Project = new string('p', 200), Model = model };

        var sonnet = RowAuditRules.PrimaryKeyValue(Row("claude-sonnet-4"));
        var haiku = RowAuditRules.PrimaryKeyValue(Row("claude-haiku-4"));

        Assert.Equal(100, sonnet.Length); // RowAudit.PrimaryKeyValues is nvarchar(100)
        Assert.StartsWith("alice|2026-06-01|ppp", sonnet);
        Assert.NotEqual(sonnet, haiku);
        Assert.Equal(sonnet, RowAuditRules.PrimaryKeyValue(Row("claude-sonnet-4")));
    }
}
