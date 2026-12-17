namespace CMS.API.Middleware;

/// <summary>
/// The single place that turns an unhandled exception into a response. The full exception is logged
/// server-side; the client gets one generic 500 with no stack trace, SQL text, or connection details.
/// Controllers keep their own 400 / 401 / 403 / 404 / 409 responses and do not add try/catch for unexpected errors.
/// </summary>
public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    public const string GenericMessage = "An unexpected error occurred.";

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled exception for {Method} {Path}", context.Request.Method, context.Request.Path);
            if (context.Response.HasStarted) throw;

            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            await context.Response.WriteAsJsonAsync(new { message = GenericMessage }, context.RequestAborted);
        }
    }
}
