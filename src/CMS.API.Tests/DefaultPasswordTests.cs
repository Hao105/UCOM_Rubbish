using CMS.API.Data;

namespace CMS.API.Tests;

public class DefaultPasswordTests
{
    // SHA-256("abc"), FIPS 180-2 test vector
    private const string AbcHash = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    [Fact]
    public void Hash_ReturnsSha256AsLowercaseHex() =>
        Assert.Equal(AbcHash, DefaultPassword.Hash("abc"));

    [Fact]
    public void HashFromConfig_UsesTheDefaultPasswordProperty() =>
        Assert.Equal(AbcHash, DefaultPassword.HashFromConfig("""{"other":1,"defaultPassword":"abc"}"""));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not json secret")]
    [InlineData("[]")]
    [InlineData("{}")]
    [InlineData("""{"defaultPassword":""}""")]
    [InlineData("""{"defaultPassword":null}""")]
    [InlineData("""{"defaultPassword":123}""")]
    public void HashFromConfig_WithoutUsablePassword_ThrowsAndDoesNotExposeTheValue(string? config)
    {
        var ex = Assert.Throws<DefaultPasswordNotConfiguredException>(() => DefaultPassword.HashFromConfig(config));
        Assert.Contains("appConfig", ex.Message);
        Assert.DoesNotContain("secret", ex.ToString());
    }
}
