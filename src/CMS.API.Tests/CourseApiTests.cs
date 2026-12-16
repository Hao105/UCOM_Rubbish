using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class CourseApiTests : IDisposable
{
    private readonly FakeCourseRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public CourseApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<ICourseRepository>(_repo));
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

    private static CourseRequest Valid(string title = "Docker 基礎") => new()
    {
        Title = title, CourseId = "DK-01", ProdCourseId = "DK", FriendlyUrl = "docker-basics", DisplayOrder = 30,
        PartnerPkid = 1, CourseGroupPkid = 1, PublishStatusPkid = 1,
        ScheduleOn = new DateOnly(2026, 5, 1), ScheduleOff = new DateOnly(2026, 5, 31),
        Hour = 4, ListPrice = 500, LearningCredit = 1.5m, CanRepeat = true, JobCategoryPkids = [1, 2],
    };

    [Fact]
    public async Task GetAll_ReturnsCourses()
    {
        var items = await _client.GetFromJsonAsync<List<Course>>("/api/courses");
        Assert.Equal(2, items!.Count);
    }

    [Fact]
    public async Task Query_ByKeyword_FiltersOnTitleOrCode()
    {
        var res = await _client.PostAsJsonAsync("/api/courses/query", new CourseQuery { Keyword = "kubern" });
        var items = await res.Content.ReadFromJsonAsync<List<Course>>();
        Assert.Single(items!);
        Assert.Equal(2, items![0].Pkid);
    }

    [Fact]
    public async Task Query_ByJobCategory_FiltersOnNtoN()
    {
        var res = await _client.PostAsJsonAsync("/api/courses/query", new CourseQuery { JobCategoryPkid = 1 });
        var items = await res.Content.ReadFromJsonAsync<List<Course>>();
        Assert.Equal([1], items!.Select(i => i.Pkid));
    }

    [Fact]
    public async Task Query_UncheckedCanRepeat_SentAsNull_DoesNotFilter()
    {
        // Checkbox unchecked = null (no filter), never false. Using raw JSON to prove null is accepted.
        var res = await _client.PostAsync("/api/courses/query",
            new StringContent("""{ "canRepeat": null }""", System.Text.Encoding.UTF8, "application/json"));
        var items = await res.Content.ReadFromJsonAsync<List<Course>>();
        Assert.Equal(2, items!.Count);
    }

    [Fact]
    public async Task Get_Unknown_Returns404()
    {
        var res = await _client.GetAsync("/api/courses/999");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Create_Returns201_AndStoresJobCategories()
    {
        var res = await _client.PostAsJsonAsync("/api/courses", Valid());
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);

        var created = await _client.GetFromJsonAsync<Course>("/api/courses/3");
        Assert.Equal([1, 2], created!.JobCategoryPkids);
    }

    [Fact]
    public async Task Create_ScheduleOffBeforeOn_Returns400()
    {
        var req = Valid();
        req.ScheduleOff = new DateOnly(2026, 4, 1);
        var res = await _client.PostAsJsonAsync("/api/courses", req);
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Create_MissingSchedule_Returns400()
    {
        var res = await _client.PostAsync("/api/courses",
            new StringContent("""{ "title": "x", "courseId": "a", "prodCourseId": "b", "friendlyUrl": "c", "partnerPkid": 1, "publishStatusPkid": 1 }""",
                System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_ReplacesJobCategories()
    {
        var req = Valid("Azure 入門（改）");
        req.Pkid = 1;
        req.JobCategoryPkids = [3];
        var res = await _client.PutAsJsonAsync("/api/courses", req);
        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);

        var updated = await _client.GetFromJsonAsync<Course>("/api/courses/1");
        Assert.Equal("Azure 入門（改）", updated!.Title);
        Assert.Equal([3], updated.JobCategoryPkids);
    }

    [Fact]
    public async Task Update_UnknownPkid_Returns404()
    {
        var req = Valid();
        req.Pkid = 999;
        var res = await _client.PutAsJsonAsync("/api/courses", req);
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Delete_Returns204_AndRemoves()
    {
        var res = await _client.DeleteAsync("/api/courses/2");
        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Null(_repo.Items.FirstOrDefault(i => i.Pkid == 2));
    }
}
