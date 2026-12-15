using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class CourseGroupsApiTests : IDisposable
{
    private readonly FakeCourseGroupRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public CourseGroupsApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<ICourseGroupRepository>(_ => _repo))));
        _client = _factory.CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    // ---- list / filter ----

    [Fact]
    public async Task GetAll_ReturnsAllRows_OrderedByPkid()
    {
        var rows = await _client.GetFromJsonAsync<List<CourseGroup>>("/api/course-groups");

        Assert.NotNull(rows);
        Assert.Equal([(short)1, (short)2, (short)3], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_WithKeyword_MatchesDescription()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups/query", new CourseGroupQuery { Keyword = "分析" });
        var rows = await res.Content.ReadFromJsonAsync<List<CourseGroup>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal([(short)2], rows!.Select(r => r.Pkid));
    }

    // ---- get ----

    [Fact]
    public async Task Get_Found_Returns200()
    {
        var res = await _client.GetAsync("/api/course-groups/3");
        var row = await res.Content.ReadFromJsonAsync<CourseGroup>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("雲端技術", row!.Description);
    }

    [Fact]
    public async Task Get_Missing_Returns404()
    {
        var res = await _client.GetAsync("/api/course-groups/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- create ----

    [Fact]
    public async Task Create_Valid_Returns201_WithNewPkid()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups", new CourseGroupRequest { Description = "資安" });

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 4 && r.Description == "資安");
    }

    [Fact]
    public async Task Create_MissingDescription_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups", new { description = "" });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_DescriptionTooLong_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups", new { description = new string('x', 101) });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- update ----

    [Fact]
    public async Task Update_Existing_Returns204_AndChangesDescription()
    {
        var res = await _client.PutAsJsonAsync("/api/course-groups",
            new CourseGroupRequest { Pkid = 1, Description = "程式設計（進階）" });

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Equal("程式設計（進階）", _repo.Rows.Single(r => r.Pkid == 1).Description);
    }

    [Fact]
    public async Task Update_Missing_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/course-groups",
            new CourseGroupRequest { Pkid = 99, Description = "x" });

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_Unused_Returns204()
    {
        var res = await _client.DeleteAsync("/api/course-groups/3");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Rows, r => r.Pkid == 3);
    }

    [Fact]
    public async Task Delete_InUseByCourseOrPartnerCourseGroup_Returns409_AndKeepsRow()
    {
        var res = await _client.DeleteAsync("/api/course-groups/2");

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 2);
    }

    [Fact]
    public async Task Delete_Missing_Returns404()
    {
        var res = await _client.DeleteAsync("/api/course-groups/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
