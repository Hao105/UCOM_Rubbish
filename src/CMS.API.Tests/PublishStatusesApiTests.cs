using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class PublishStatusesApiTests : IDisposable
{
    private readonly FakePublishStatusRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public PublishStatusesApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<IPublishStatusRepository>(_ => _repo))));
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
        var rows = await _client.GetFromJsonAsync<List<PublishStatus>>("/api/publish-statuses");

        Assert.NotNull(rows);
        Assert.Equal([(byte)1, (byte)2, (byte)3], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_WithKeyword_MatchesDescription()
    {
        var res = await _client.PostAsJsonAsync("/api/publish-statuses/query", new PublishStatusQuery { Keyword = "發布" });
        var rows = await res.Content.ReadFromJsonAsync<List<PublishStatus>>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal([(byte)2], rows!.Select(r => r.Pkid));
    }

    [Fact]
    public async Task Query_WithBoolFilter_IsTriState()
    {
        var res = await _client.PostAsJsonAsync("/api/publish-statuses/query", new PublishStatusQuery { IsDiscontinued = true });
        var rows = await res.Content.ReadFromJsonAsync<List<PublishStatus>>();

        Assert.Equal([(byte)3], rows!.Select(r => r.Pkid));
    }

    // ---- get ----

    [Fact]
    public async Task Get_Found_Returns200()
    {
        var res = await _client.GetAsync("/api/publish-statuses/2");
        var row = await res.Content.ReadFromJsonAsync<PublishStatus>();

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("已發布", row!.Description);
    }

    [Fact]
    public async Task Get_Missing_Returns404()
    {
        var res = await _client.GetAsync("/api/publish-statuses/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- create ----

    [Fact]
    public async Task Create_NewPkid_Returns201()
    {
        var req = new PublishStatusRequest { Pkid = 4, Description = "待審", IsDraft = true };

        var res = await _client.PostAsJsonAsync("/api/publish-statuses", req);

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 4 && r.Description == "待審");
    }

    [Fact]
    public async Task Create_DuplicatePkid_Returns409()
    {
        var req = new PublishStatusRequest { Pkid = 1, Description = "重複" };

        var res = await _client.PostAsJsonAsync("/api/publish-statuses", req);

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
    }

    [Fact]
    public async Task Create_MissingDescription_Returns400()
    {
        var res = await _client.PostAsJsonAsync("/api/publish-statuses",
            new { pkid = 5, description = "", isDraft = false });

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    // ---- update ----

    [Fact]
    public async Task Update_Existing_Returns204_AndChangesFlags()
    {
        var req = new PublishStatusRequest { Pkid = 1, Description = "草稿（更新）", IsDraft = false, IsPublished = true };

        var res = await _client.PutAsJsonAsync("/api/publish-statuses", req);

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        var row = _repo.Rows.Single(r => r.Pkid == 1);
        Assert.Equal("草稿（更新）", row.Description);
        Assert.True(row.IsPublished);
    }

    [Fact]
    public async Task Update_Missing_Returns404()
    {
        var res = await _client.PutAsJsonAsync("/api/publish-statuses",
            new PublishStatusRequest { Pkid = 99, Description = "x" });

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    // ---- delete ----

    [Fact]
    public async Task Delete_Unreferenced_Returns204()
    {
        var res = await _client.DeleteAsync("/api/publish-statuses/3");

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.DoesNotContain(_repo.Rows, r => r.Pkid == 3);
    }

    [Fact]
    public async Task Delete_ReferencedByCourseOrPromotion_Returns409()
    {
        var res = await _client.DeleteAsync("/api/publish-statuses/2");

        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
        Assert.Contains(_repo.Rows, r => r.Pkid == 2);
    }

    [Fact]
    public async Task Delete_Missing_Returns404()
    {
        var res = await _client.DeleteAsync("/api/publish-statuses/99");

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }
}
