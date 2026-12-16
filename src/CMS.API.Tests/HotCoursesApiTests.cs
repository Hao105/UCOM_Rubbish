using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class HotCoursesApiTests : IDisposable
{
    private readonly FakeHotCourseRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public HotCoursesApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Scoped<IHotCourseRepository>(_ => _repo));
                s.Replace(ServiceDescriptor.Scoped<IAuthRepository>(_ => new FakeAuthRepository()));
            }));
        var token = TestAuth.LoginAsync(_factory.CreateClient(), "alice", FakeAuthRepository.AlicePassword)
            .GetAwaiter().GetResult();
        _client = _factory.CreateClient();
        _client.UseBearer(token);
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private record ErrorBody(string Message);

    // ---- list / filter ----

    [Fact]
    public async Task GetAll_ReturnsAllRows_OrderedByDisplayOrderThenPkidDesc()
    {
        var rows = await _client.GetFromJsonAsync<List<HotCourse>>("/api/hot-courses");

        // pkid 2 (order 10), then order 20: pkid 3 before pkid 1 (pkid DESC)
        Assert.Equal([2, 3, 1], rows!.Select(r => r.Pkid));
        Assert.Equal("PY-101", rows![0].CourseId);
        Assert.Equal("Python 入門", rows![0].CourseTitle);
    }

    [Theory]
    [InlineData("az-900", new[] { 1 })]   // CourseId, case-insensitive
    [InlineData("資安", new[] { 3 })]      // Title
    public async Task Query_WithKeyword_MatchesCourseIdOrTitle(string keyword, int[] expected)
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses/query", new HotCourseQuery { Keyword = keyword });
        var rows = await res.Content.ReadFromJsonAsync<List<HotCourse>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(expected, rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_ByCoursePkid_ReturnsOnlyThatCourse()
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses/query", new HotCourseQuery { CoursePkid = 20 });
        var rows = await res.Content.ReadFromJsonAsync<List<HotCourse>>();

        Assert.Equal([2], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_ByEnable_ReturnsOnlyMatchingRows()
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses/query", new HotCourseQuery { Enable = false });
        var rows = await res.Content.ReadFromJsonAsync<List<HotCourse>>();

        Assert.Equal([3], rows!.Select(r => r.Pkid));
    }

    // ---- get ----

    [Fact]
    public async Task Get_Found_Returns200_WithCourseLabels()
    {
        var res = await _client.GetAsync("/api/hot-courses/1");
        var row = await res.Content.ReadFromJsonAsync<HotCourse>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal(10, row!.CoursePkid);
        Assert.Equal("AZ-900", row.CourseId);
    }

    [Fact]
    public async Task Get_Missing_Returns404()
    {
        var res = await _client.GetAsync("/api/hot-courses/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- create ----

    [Fact]
    public async Task Create_Valid_Returns201_WithNewPkid()
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses",
            new HotCourseRequest { DisplayOrder = 5, CoursePkid = 30, Enable = true });

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 4 && r.CoursePkid == 30 && r.DisplayOrder == 5 && r.Enable);
    }

    [Fact]
    public async Task Create_WithoutEnable_DefaultsToEnabled()
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses", new { displayOrder = 1, coursePkid = 10 });

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.True(_repo.Rows.Single(r => r.Pkid == 4).Enable);
    }

    [Theory]
    [InlineData(0)]    // missing / not selected
    [InlineData(-1)]
    public async Task Create_InvalidCoursePkid_Returns400(int coursePkid)
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses", new { displayOrder = 1, coursePkid });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_NegativeDisplayOrder_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses", new { displayOrder = -1, coursePkid = 10 });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_UnknownCourse_Returns400_WithMessage()
    {
        var res = await _client.PostAsJsonAsync("/api/hot-courses",
            new HotCourseRequest { DisplayOrder = 1, CoursePkid = 999 });
        var body = await res.Content.ReadFromJsonAsync<ErrorBody>();

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal("找不到指定的課程", body!.Message);
        Assert.Equal(3, _repo.Rows.Count);
    }

    // ---- update ----

    [Fact]
    public async Task Update_Existing_Returns204_AndChangesRow()
    {
        var res = await _client.PutAsJsonAsync("/api/hot-courses",
            new HotCourseRequest { Pkid = 1, DisplayOrder = 99, CoursePkid = 20, Enable = false });

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var row = _repo.Rows.Single(r => r.Pkid == 1);
        Assert.Equal((99, 20, false, "PY-101"), (row.DisplayOrder, row.CoursePkid, row.Enable, row.CourseId));
    }

    [Fact]
    public async Task Update_Missing_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/hot-courses",
            new HotCourseRequest { Pkid = 99, DisplayOrder = 1, CoursePkid = 10 });

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Update_UnknownCourse_Returns400_AndKeepsRow()
    {
        var res = await _client.PutAsJsonAsync("/api/hot-courses",
            new HotCourseRequest { Pkid = 1, DisplayOrder = 1, CoursePkid = 999 });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(10, _repo.Rows.Single(r => r.Pkid == 1).CoursePkid);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_Existing_Returns204()
    {
        var res = await _client.DeleteAsync("/api/hot-courses/2");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Rows, r => r.Pkid == 2);
    }

    [Fact]
    public async Task Delete_Missing_Returns404()
    {
        var res = await _client.DeleteAsync("/api/hot-courses/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
