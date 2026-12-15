using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class CoursesApiTests : IDisposable
{
    private readonly FakeCourseRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public CoursesApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<ICourseRepository>(_ => _repo))));
        _client = _factory.CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private static CourseRequest ValidRequest(int pkid = 0) => new()
    {
        Pkid = pkid,
        Title = "新課程",
        CourseId = "NEW1",
        ProdCourseId = "P-NEW1",
        FriendlyUrl = "new-course",
        DisplayOrder = 20,
        PartnerPkid = 1,
        CourseGroupPkid = null,
        PublishStatusPkid = 2,
        ScheduleOn = new DateOnly(2026, 5, 1),
        ScheduleOff = new DateOnly(2036, 5, 1),
        Hour = 16,
        ListPrice = 4000,
        LearningCredit = 1.0m,
        CanRepeat = true,
        CertificationPkids = [1],
        JobCategoryPkids = [1, 2],
    };

    // ---- list / filter ----

    [Fact]
    public async Task GetAll_OrdersByDisplayOrderThenPkidDesc()
    {
        var rows = await _client.GetFromJsonAsync<List<Course>>("/api/courses");

        Assert.NotNull(rows);
        // DisplayOrder 5 (pkid 2) first, then DisplayOrder 10 with pkid DESC (3, 1)
        Assert.Equal([2, 3, 1], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task GetAll_IncludesJoinedLabels()
    {
        var rows = await _client.GetFromJsonAsync<List<Course>>("/api/courses");
        var first = rows!.Single(r => r.Pkid == 1);

        Assert.Equal("Alpha", first.PartnerName);
        Assert.Equal("程式設計", first.CourseGroupDescription);
        Assert.Equal("已發布", first.PublishStatusDescription);
    }

    [Fact]
    public async Task Query_WithKeyword_MatchesCourseId()
    {
        var res = await _client.PostAsJsonAsync("/api/courses/query", new CourseQuery { Keyword = "da2" });
        var rows = await res.Content.ReadFromJsonAsync<List<Course>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal([2], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_ByPartner_FiltersRows()
    {
        var res = await _client.PostAsJsonAsync("/api/courses/query", new CourseQuery { PartnerPkid = 1 });
        var rows = await res.Content.ReadFromJsonAsync<List<Course>>();

        Assert.Equal([3, 1], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_ByScheduleOnRange_IsInclusive()
    {
        var res = await _client.PostAsJsonAsync("/api/courses/query", new CourseQuery
        {
            ScheduleOnFrom = new DateOnly(2026, 1, 1),
            ScheduleOnTo = new DateOnly(2026, 3, 1),
        });
        var rows = await res.Content.ReadFromJsonAsync<List<Course>>();

        Assert.Equal([2, 1], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_CanRepeatTriState_FiltersWhenSet()
    {
        var res = await _client.PostAsJsonAsync("/api/courses/query", new CourseQuery { CanRepeat = false });
        var rows = await res.Content.ReadFromJsonAsync<List<Course>>();

        Assert.Equal([2], rows!.Select(r => r.Pkid));
    }

    // ---- get ----

    [Fact]
    public async Task Get_Found_IncludesNToNLists()
    {
        var res = await _client.GetAsync("/api/courses/1");
        var row = await res.Content.ReadFromJsonAsync<Course>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal([1], row!.CertificationPkids);
        Assert.Equal([1], row.JobCategoryPkids);
    }

    [Fact]
    public async Task Get_Missing_Returns404()
    {
        var res = await _client.GetAsync("/api/courses/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- create ----

    [Fact]
    public async Task Create_Valid_Returns201_WithNewPkid()
    {
        var res = await _client.PostAsJsonAsync("/api/courses", ValidRequest());

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 4 && r.Title == "新課程");
    }

    [Fact]
    public async Task Create_MissingTitle_Returns400()
    {
        var req = ValidRequest();
        req.Title = "";

        var res = await _client.PostAsJsonAsync("/api/courses", req);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_MissingPartner_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/courses", new
        {
            title = "x", courseId = "x", prodCourseId = "x", friendlyUrl = "x", displayOrder = 1,
            publishStatusPkid = 1, scheduleOn = "2026-01-01", scheduleOff = "2026-01-02",
            hour = 1, listPrice = 1, learningCredit = 1, canRepeat = false,
        });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_CourseIdTooLong_Returns400()
    {
        var req = ValidRequest();
        req.CourseId = new string('x', 51);

        var res = await _client.PostAsJsonAsync("/api/courses", req);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- update ----

    [Fact]
    public async Task Update_Existing_Returns204_AndChangesFields()
    {
        var req = ValidRequest(pkid: 1);
        req.Title = "C# 入門（修訂）";

        var res = await _client.PutAsJsonAsync("/api/courses", req);

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Equal("C# 入門（修訂）", _repo.Rows.Single(r => r.Pkid == 1).Title);
    }

    [Fact]
    public async Task Update_Missing_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/courses", ValidRequest(pkid: 99));

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_Unreferenced_Returns204()
    {
        var res = await _client.DeleteAsync("/api/courses/3");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Rows, r => r.Pkid == 3);
    }

    [Fact]
    public async Task Delete_ReferencedByChildTable_Returns409_AndKeepsRow()
    {
        var res = await _client.DeleteAsync("/api/courses/2");

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 2);
    }

    [Fact]
    public async Task Delete_Missing_Returns404()
    {
        var res = await _client.DeleteAsync("/api/courses/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
