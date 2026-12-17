using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class PublishStatusApiTests : IDisposable
{
    private readonly FakePublishStatusRepository _repo = new();
    private readonly FakeLookupRepository _lookups = new()
    {
        PublishStatuses = { new LookupItem { Pkid = 1, Label = "Draft" }, new LookupItem { Pkid = 2, Label = "Published" } },
    };
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public PublishStatusApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IPublishStatusRepository>(_repo));
                s.Replace(ServiceDescriptor.Singleton<ILookupRepository>(_lookups));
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
    public async Task GetAll_ReturnsAllOrderedByPkid()
    {
        var items = await _client.GetFromJsonAsync<List<PublishStatus>>("/api/publish-statuses");
        Assert.Equal([1, 2, 3], items!.Select(i => i.Pkid));
    }

    [Fact]
    public async Task Query_FiltersByKeywordAndFlags()
    {
        var byKeyword = await (await _client.PostAsJsonAsync("/api/publish-statuses/query",
            new PublishStatusQuery { Keyword = "上" })).Content.ReadFromJsonAsync<List<PublishStatus>>();
        Assert.Equal([2], byKeyword!.Select(i => i.Pkid));

        var byFlag = await (await _client.PostAsJsonAsync("/api/publish-statuses/query",
            new PublishStatusQuery { IsDiscontinued = true })).Content.ReadFromJsonAsync<List<PublishStatus>>();
        Assert.Equal([3], byFlag!.Select(i => i.Pkid));
    }

    [Fact]
    public async Task Get_ExistingPkid_Returns200_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/api/publish-statuses/2")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/publish-statuses/99")).StatusCode);
    }

    [Fact]
    public async Task Create_ValidRequest_Returns201()
    {
        var res = await _client.PostAsJsonAsync("/api/publish-statuses",
            new PublishStatusRequest { Pkid = 4, Description = "待審", IsDraft = true });

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Items, i => i.Pkid == 4 && i.Description == "待審");
    }

    [Fact]
    public async Task Create_DuplicatePkid_Returns409()
    {
        var res = await _client.PostAsJsonAsync("/api/publish-statuses",
            new PublishStatusRequest { Pkid = 1, Description = "dup" });
        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
    }

    [Theory]
    [InlineData("", 5)]     // missing description
    [InlineData("x", 300)]  // pkid outside tinyint range
    public async Task Create_InvalidRequest_Returns400(string description, int pkid)
    {
        var res = await _client.PostAsJsonAsync("/api/publish-statuses",
            new PublishStatusRequest { Pkid = pkid, Description = description });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Update_ExistingPkid_Returns204_UnknownPkid_Returns404()
    {
        var ok = await _client.PutAsJsonAsync("/api/publish-statuses",
            new PublishStatusRequest { Pkid = 2, Description = "已上架", IsPublished = true });
        Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        Assert.Equal("已上架", _repo.Items.Single(i => i.Pkid == 2).Description);

        var missing = await _client.PutAsJsonAsync("/api/publish-statuses",
            new PublishStatusRequest { Pkid = 99, Description = "x" });
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }

    [Fact]
    public async Task Delete_ExistingPkid_Returns204_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync("/api/publish-statuses/3")).StatusCode);
        Assert.DoesNotContain(_repo.Items, i => i.Pkid == 3);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.DeleteAsync("/api/publish-statuses/99")).StatusCode);
    }

    [Fact]
    public async Task Lookup_PublishStatuses_ReturnsPkidAndLabel()
    {
        var res = await _client.GetAsync("/api/lookups/publish-statuses");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var items = await res.Content.ReadFromJsonAsync<List<LookupItem>>();
        Assert.NotNull(items);
        Assert.Equal(new[] { (1, "Draft"), (2, "Published") }, items!.Select(i => (i.Pkid, i.Label)));
    }
}
