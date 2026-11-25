using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace SubTracker.Api.Validation;

/// <summary>
/// Записує ProblemDetails з типом вмісту application/problem+json (RFC 9457).
/// Звичайний ObjectResult для цього не підходить: атрибут [Produces("application/json")]
/// на контролері перезаписує його ContentTypes, і клієнт отримав би application/json.
/// </summary>
public sealed class ProblemJsonResult(ProblemDetails problem) : IActionResult
{
    public async Task ExecuteResultAsync(ActionContext context)
    {
        var http = context.HttpContext;
        var json = http.RequestServices.GetRequiredService<IOptions<JsonOptions>>().Value.JsonSerializerOptions;
        http.Response.StatusCode = problem.Status ?? StatusCodes.Status400BadRequest;
        await http.Response.WriteAsJsonAsync(problem, problem.GetType(), json, "application/problem+json", http.RequestAborted);
    }
}
