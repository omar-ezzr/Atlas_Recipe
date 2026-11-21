using API.Extensions;
using Core.Application.DTO.Ai;
using Core.Application.Interfaces.Services;
using Core.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

[ApiController]
[Authorize(Roles = AppRoles.ContentStaff)]
[Route("api/admin/ai/recipes")]
public sealed class AdminAiRecipesController(IAiRecipeGenerationService service, ICuisineOperatorAccess access) : ControllerBase
{
    [HttpPost("generate")]
    public async Task<IActionResult> Generate([FromBody] GenerateRecipeRequest request, CancellationToken cancellationToken)
    {
        if (User.IsInRole(AppRoles.Operator))
        {
            if (!User.TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem();
            var cuisine = await access.GetCuisineIdAsync(userId, cancellationToken);
            if (!cuisine.HasValue || cuisine != request.CuisineId) return Forbid();
        }
        try
        {
            var result = await service.GenerateAsync(request, cancellationToken);
            return result.IsSuccess ? Ok(result.Value) : this.ToActionResult(result, "cuisine_not_found", "Active cuisine not found.");
        }
        catch (AiRecipeException exception)
        {
            var (status, code, message) = exception.Error switch
            {
                AiRecipeError.Configuration => (503, "ai_not_configured", "Recipe generation is not configured."),
                AiRecipeError.Timeout => (504, "ai_timeout", "Recipe generation timed out."),
                AiRecipeError.RateLimit => (429, "ai_rate_limited", "Recipe generation is temporarily rate limited."),
                AiRecipeError.InvalidResponse => (502, "ai_invalid_response", "The recipe provider returned an invalid recipe."),
                _ => (502, "ai_provider_error", "The recipe provider is unavailable.")
            };
            return StatusCode(status, this.ApiError(code, message));
        }
    }
}
