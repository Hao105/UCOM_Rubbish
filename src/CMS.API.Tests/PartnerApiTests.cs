using System.Net;
using System.Net.Http.Json;
using CMS.API.Models;
using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CMS.API.Tests;

public class PartnerApiTests : IDisposable
{
    private readonly FakePartnerRepository _repo = new();
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;

    public PartnerApiTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s =>
            {
                s.Replace(ServiceDescriptor.Singleton<IPartnerRepository>(_repo));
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

    private static PartnerRequest Valid(string name = "Oracle") => new()
    {
        Name = name, AppKey = "OR", NameOnPartnerMenu = "甲骨文", NameOnCourseDetailPage = "Oracle", DisplayOrder = 30,
    };

    [Fact]
    public async Task GetAll_ReturnsOrderedByDisplayOrder()
    {
        var items = await _client.GetFromJsonAsync<List<Partner>>("/api/partners");
        Assert.Equal([1, 2], items!.Select(i => i.Pkid));
    }

    [Fact]
    public async Task Query_MatchesKeywordAcrossNameFields()
    {
        var items = await (await _client.PostAsJsonAsync("/api/partners/query", new PartnerQuery { Keyword = "思科" }))
            .Content.ReadFromJsonAsync<List<Partner>>();
        Assert.Equal([2], items!.Select(i => i.Pkid));
    }

    [Fact]
    public async Task Get_ExistingPkid_Returns200_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/api/partners/1")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync("/api/partners/99")).StatusCode);
    }

    [Fact]
    public async Task Create_ValidRequest_Returns201WithNewPkid()
    {
        var res = await _client.PostAsJsonAsync("/api/partners", Valid());
        var body = await res.Content.ReadFromJsonAsync<Dictionary<string, int>>();

        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        Assert.Equal(3, body!["pkid"]);
        Assert.Equal("Oracle", _repo.Items.Single(i => i.Pkid == 3).Name);
    }

    [Fact]
    public async Task Create_MissingRequiredField_Returns400()
    {
        var req = Valid();
        req.Name = "";
        var res = await _client.PostAsJsonAsync("/api/partners", req);
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal(2, _repo.Items.Count);
    }

    [Fact]
    public async Task Update_ExistingPkid_Returns204_UnknownPkid_Returns404()
    {
        var req = Valid("Cisco Systems");
        req.Pkid = 2;
        Assert.Equal(HttpStatusCode.NoContent, (await _client.PutAsJsonAsync("/api/partners", req)).StatusCode);
        Assert.Equal("Cisco Systems", _repo.Items.Single(i => i.Pkid == 2).Name);

        req.Pkid = 99;
        Assert.Equal(HttpStatusCode.NotFound, (await _client.PutAsJsonAsync("/api/partners", req)).StatusCode);
    }

    [Fact]
    public async Task Delete_ExistingPkid_Returns204_UnknownPkid_Returns404()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync("/api/partners/2")).StatusCode);
        Assert.DoesNotContain(_repo.Items, i => i.Pkid == 2);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.DeleteAsync("/api/partners/99")).StatusCode);
    }
}
