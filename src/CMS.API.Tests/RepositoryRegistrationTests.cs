using CMS.API.Repositories;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace CMS.API.Tests;

public class RepositoryRegistrationTests
{
    [Fact]
    public void Every_repository_interface_is_registered_at_most_once()
    {
        var registrations = ReadServiceRegistrations();
        Assert.NotEmpty(registrations); // guard: the capture actually saw Program.cs's registrations

        var repositoryInterfaces = typeof(IAppRoleRepository).Assembly.GetTypes()
            .Where(t => t.IsInterface && t.Namespace == typeof(IAppRoleRepository).Namespace && t.Name.EndsWith("Repository"))
            .ToList();
        Assert.NotEmpty(repositoryInterfaces); // guard: the reflection found the interfaces

        var duplicates = repositoryInterfaces
            .Select(i => (Interface: i.Name, Count: registrations.Count(d => d.ServiceType == i)))
            .Where(x => x.Count > 1)
            .ToList();

        Assert.Empty(duplicates);
    }

    // The host's IServiceCollection is the same instance Program.cs registers into. Capturing the reference
    // and reading it after the host has been built gives the final registration list.
    private static IReadOnlyList<ServiceDescriptor> ReadServiceRegistrations()
    {
        IServiceCollection? services = null;
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.ConfigureServices(s => services = s));
        factory.CreateClient(); // builds the host, which runs Program.cs
        return services!.ToList();
    }
}
