using System.IdentityModel.Tokens.Jwt;
using CMS.API.Authorization;
using CMS.API.Data;
using CMS.API.Middleware;
using CMS.API.Repositories;
using CMS.API.Services;
using Dapper;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Dapper type handlers for date / time columns
SqlMapper.AddTypeHandler(new DateOnlyTypeHandler());
SqlMapper.AddTypeHandler(new TimeOnlyTypeHandler());

builder.Services.AddSingleton<IDbConnectionFactory, SqlConnectionFactory>();
builder.Services.AddScoped<IAppRoleRepository, AppRoleRepository>();
builder.Services.AddScoped<IMenuRepository, MenuRepository>();
builder.Services.AddScoped<IMenuItemRepository, MenuItemRepository>();
builder.Services.AddScoped<IMenuAuthorizationRepository, MenuAuthorizationRepository>();
builder.Services.AddScoped<IAppUserRepository, AppUserRepository>();
builder.Services.AddScoped<IPublishStatusRepository, PublishStatusRepository>();
builder.Services.AddScoped<IPartnerRepository, PartnerRepository>();
builder.Services.AddScoped<ICourseGroupRepository, CourseGroupRepository>();
builder.Services.AddScoped<ICourseRepository, CourseRepository>();
builder.Services.AddScoped<IFeaturedPromoItemRepository, FeaturedPromoItemRepository>();
builder.Services.AddScoped<IHotCourseRepository, HotCourseRepository>();
builder.Services.AddScoped<ILookupRepository, LookupRepository>();
builder.Services.AddScoped<IAuthRepository, AuthRepository>();
builder.Services.AddScoped<IRowAuditRepository, RowAuditRepository>();
builder.Services.AddScoped<IModelPriceRepository, ModelPriceRepository>();
builder.Services.AddScoped<ModelPriceLookup>();
builder.Services.AddScoped<ITokenUsageRepository, TokenUsageRepository>();
builder.Services.AddScoped<TokenUsageService>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<IRowAuditWriter, RowAuditWriter>();
builder.Services.AddScoped<IAppConfigProvider, AppConfigProvider>();
builder.Services.AddScoped<IAuthService, AuthService>();

// JWT bearer authentication. The signing key lives in SysConfig, so the token is validated per request
// in OnMessageReceived with the key read from there (see JwtValidation).
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = async ctx =>
            {
                // The handler reads the Bearer header only after this event, so read it here.
                const string prefix = "Bearer ";
                var authorization = ctx.Request.Headers.Authorization.ToString();
                if (!authorization.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return; // anonymous request: no config lookup
                var token = authorization[prefix.Length..].Trim();

                var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
                if (!handler.CanReadToken(token)) { ctx.Fail("malformed token"); return; }

                var config = await ctx.HttpContext.RequestServices
                    .GetRequiredService<IAppConfigProvider>().GetAsync();
                try
                {
                    ctx.Principal = handler.ValidateToken(token, JwtValidation.ParametersFor(config.SymmetricSecurityKey), out _);
                    ctx.Success();
                }
                catch (SecurityTokenException ex)
                {
                    ctx.Fail(ex);
                }
            },
        };
    });

// Global authorization: every endpoint needs an authenticated user unless it opts out with [AllowAnonymous].
// A token with a pending password change (pwd_change_required) is refused everywhere except
// endpoints marked [AllowPendingPasswordChange]. [Authorize(Roles)] uses DefaultPolicy, so it gets the same rule.
builder.Services.AddSingleton<IAuthorizationHandler, NoPendingPasswordChangeHandler>();
var authenticatedAndNotPending = new AuthorizationPolicyBuilder()
    .RequireAuthenticatedUser()
    .AddRequirements(new NoPendingPasswordChangeRequirement())
    .Build();
builder.Services.AddAuthorizationBuilder()
    .SetDefaultPolicy(authenticatedAndNotPending)
    .SetFallbackPolicy(authenticatedAndNotPending);

builder.Services.AddControllers();
// Live Metrics / request telemetry. Enabled only when a connection string is configured
// (APPLICATIONINSIGHTS_CONNECTION_STRING env var or ApplicationInsights:ConnectionString,
// via user secrets / env, never committed). Without it, nothing is registered.
if (!string.IsNullOrWhiteSpace(builder.Configuration["ApplicationInsights:ConnectionString"])
    || !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("APPLICATIONINSIGHTS_CONNECTION_STRING")))
{
    builder.Services.AddApplicationInsightsTelemetry();
}
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

const string LocalhostCors = "Localhost";
builder.Services.AddCors(options =>
{
    options.AddPolicy(LocalhostCors, policy => policy
        .SetIsOriginAllowed(origin => Uri.TryCreate(origin, UriKind.Absolute, out var uri) && uri.IsLoopback)
        .AllowAnyHeader()
        .AllowAnyMethod());
});

var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>(); // outermost: catches anything the rest of the pipeline throws
app.UseSwagger();
app.UseSwaggerUI(); // served at /swagger

app.UseCors(LocalhostCors);
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

await app.RunAsync();

public partial class Program { }
