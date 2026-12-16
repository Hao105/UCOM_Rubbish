using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class CourseGroupApiTests : IDisposable
{
    private readonly FakeCourseGroupRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public CourseGroupApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<ICourseGroupRepository>(_repo));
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

    [Fact]
    public async Task GetAll_ReturnsAll()
    {
        var items = await _client.GetFromJsonAsync<List<CourseGroup>>("/api/course-groups");
        Assert.Equal(2, items!.Count);
    }

    [Fact]
    public async Task Query_FiltersByKeyword()
    {
        var items = await (await _client.PostAsJsonAsync("/api/course-groups/query", new CourseGroupQuery { Keyword = "雲端" }))
            .Content.ReadFromJsonAsync<List<CourseGroup>>();
        Assert.Equal([2], items!.Select(i => i.Pkid));
    }

    [Fact]
    public async Task Get_ExistingPkid_Returns200_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/api/course-groups/1")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/course-groups/99")).StatusCode);
    }

    [Fact]
    public async Task Create_Returns201WithNewPkid()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups", new CourseGroupRequest { Description = "AI" });
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, int>>();
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Equal(3, body!["pkid"]);
    }

    [Fact]
    public async Task Create_MissingDescription_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/course-groups", new CourseGroupRequest { Description = "" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(2, _repo.Items.Count);
    }

    [Fact]
    public async Task Update_ExistingPkid_Returns204_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.NoContent,
            (await _client.PutAsJsonAsync("/api/course-groups", new CourseGroupRequest { Pkid = 1, Description = "資安" })).StatusCode);
        Assert.Equal("資安", _repo.Items.Single(i => i.Pkid == 1).Description);
        Assert.Equal(HttpStatusCode.NotFound,
            (await _client.PutAsJsonAsync("/api/course-groups", new CourseGroupRequest { Pkid = 99, Description = "x" })).StatusCode);
    }

    [Fact]
    public async Task Delete_ExistingPkid_Returns204_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync("/api/course-groups/2")).StatusCode);
        Assert.DoesNotContain(_repo.Items, i => i.Pkid == 2);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.DeleteAsync("/api/course-groups/99")).StatusCode);
    }
}
