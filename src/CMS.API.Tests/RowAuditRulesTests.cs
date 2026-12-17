using System.Security.Claims;
using CMS.API.Models;
using CMS.API.Services;

namespace CMS.API.Tests;

public class RowAuditRulesTests
{
    [Fact]
    public void PrimaryKeyValue_IsThePkidAsString()
    {
        Assert.Equal("7", RowAuditRules.PrimaryKeyValue(new CourseGroup { Pkid = 7, Description = "x" }));
    }

    [Fact]
    public void FirstStringValue_IsTheFirstStringPropertyInDeclarationOrder()
    {
        // Partner declares Pkid (int), then Name (string): Name is the first string property.
        var partner = new Partner { Pkid = 1, Name = "Acme", AppKey = "ak", NameOnPartnerMenu = "m", NameOnCourseDetailPage = "d" };
        Assert.Equal("Acme", RowAuditRules.FirstStringValue(partner));
    }

    [Fact]
    public void FirstStringValue_ForFeaturedPromoItem_IsTopic_NotTrainingCenterName()
    {
        var item = new FeaturedPromoItem { Pkid = 1, Topic = "新課上架", TrainingCenterName = "台北中心" };
        Assert.Equal("新課上架", RowAuditRules.FirstStringValue(item));
    }

    [Fact]
    public void FirstStringValue_ForRoleMenuGrant_NamesTheRoleAndTheMenuItem()
    {
        var grant = new RoleMenuGrant { Pkid = 1, RoleId = "Admin", MenuItemId = 2, LabelZh = "角色", LabelEn = "AppRole" };
        Assert.Equal("Admin: 角色 AppRole", RowAuditRules.FirstStringValue(grant));
    }

    [Fact]
    public void ChangedColumns_ListsExactlyTheChangedPropertyNames()
    {
        var before = new Partner { Pkid = 1, Name = "Acme", AppKey = "ak", DisplayOrder = 1 };
        var after = new Partner { Pkid = 1, Name = "Acme Corp", AppKey = "ak", DisplayOrder = 2 };
        Assert.Equal("Name, DisplayOrder", RowAuditRules.ChangedColumns(before, after));
    }

    [Fact]
    public void ChangedColumns_IsEmptyWhenNothingChanged()
    {
        var before = new CourseGroup { Pkid = 1, Description = "雲端" };
        var after = new CourseGroup { Pkid = 1, Description = "雲端" };
        Assert.Equal("", RowAuditRules.ChangedColumns(before, after));
    }

    [Fact]
    public void ChangedColumns_IgnoresCollectionProperties()
    {
        // n-n lists are not columns: a change there alone must not produce an Update entry.
        var before = new Course { Pkid = 1, Title = "t", JobCategoryPkids = [1] };
        var after = new Course { Pkid = 1, Title = "t", JobCategoryPkids = [2] };
        Assert.Equal("", RowAuditRules.ChangedColumns(before, after));
    }

    [Fact]
    public void Truncate_CapsActionDescAt1000Characters()
    {
        var long1500 = new string('a', 1500);
        var result = RowAuditRules.Truncate(long1500, RowAuditRules.MaxActionDescLength);
        Assert.Equal(1000, result.Length);
        Assert.Equal("short", RowAuditRules.Truncate("short", RowAuditRules.MaxActionDescLength));
    }

    [Fact]
    public void ResolveUserName_ReadsTheJwtUserNameClaim()
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([new Claim(AuthClaims.UserName, "alice")], "Bearer"));
        Assert.Equal("alice", RowAuditRules.ResolveUserName(user));
    }

    [Fact]
    public void ResolveUserName_FallsBackToSystem_WithNoAuthenticatedUser()
    {
        Assert.Equal("system", RowAuditRules.ResolveUserName(null));
        Assert.Equal("system", RowAuditRules.ResolveUserName(new ClaimsPrincipal(new ClaimsIdentity())));
    }

    [Fact]
    public void ResolveUserName_FallsBackToSystem_WhenClaimIsMissing()
    {
        var user = new ClaimsPrincipal(new ClaimsIdentity([], "Bearer"));
        Assert.Equal("system", RowAuditRules.ResolveUserName(user));
    }
}
