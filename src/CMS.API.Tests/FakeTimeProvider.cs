namespace CMS.API.Tests;

/// <summary>A TimeProvider whose clock is fixed by the test, so date-window rules are deterministic.</summary>
public class FakeTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}
