using CMS.API.Services;

namespace CMS.API.Tests;

public class PasswordPolicyTests
{
    [Theory]
    [InlineData("Abc!defg")]   // upper + lower + symbol
    [InlineData("Abcdefg1")]   // upper + lower + digit
    [InlineData("abc1!xyz")]   // lower + digit + symbol
    [InlineData("ABC1!xyz")]   // upper + digit + symbol
    [InlineData("Abcdefgh1234!")]
    public void AcceptsEightOrMoreCharsWithThreeClasses(string password) =>
        Assert.True(PasswordPolicy.IsValid(password));

    [Theory]
    [InlineData("Ab1!")]       // under 8, four classes
    [InlineData("abcdefgh")]   // one class
    [InlineData("ABCDEFG1")]   // upper + digit only
    [InlineData("abcdefg!")]   // lower + symbol only
    [InlineData("12345678")]   // digits only
    [InlineData("")]
    public void RejectsShortOrFewerThanThreeClasses(string password) =>
        Assert.False(PasswordPolicy.IsValid(password));

    [Fact]
    public void Space_IsNotCountedAsSymbol()
    {
        // lower + digit + space: only 2 classes once the space is excluded
        Assert.False(PasswordPolicy.IsValid("abcdefg 1"));
    }
}
