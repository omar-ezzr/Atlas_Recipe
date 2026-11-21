using API.Extensions;
using Core.Application.DTO.Recipe;
using Core.Application.Interfaces.Services;
using Core.Domain.Constants;
using Core.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

[ApiController, Route("api/admin/recipes")]
public sealed class AdminRecipesController(IRecipeService recipes, ICuisineOperatorAccess access) : ControllerBase
{
    [Authorize(Roles = AppRoles.Admin)]
    [HttpGet("publication")]
    public async Task<IActionResult> List([FromQuery] RecipeStatus status = RecipeStatus.Draft, [FromQuery] int page = 1, [FromQuery] int pageSize = 10, CancellationToken ct = default)
    {
        if (!Enum.IsDefined(status)) return BadRequest(this.ApiError("validation_failed", "Invalid recipe status."));
        return Ok(await recipes.GetAdminPagedAsync(status, page, pageSize, ct));
    }

    [Authorize(Roles = AppRoles.ContentStaff)]
    [HttpPost("drafts")]
    public async Task<IActionResult> CreateDraft([FromBody] CreateRecipeDto dto, CancellationToken ct)
    {
        if (!User.TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem();
        if (User.IsInRole(AppRoles.Operator))
        {
            var cuisine = await access.GetCuisineIdAsync(userId, ct);
            if (!cuisine.HasValue || cuisine != dto.CuisineId) return Forbid();
        }
        var result = await recipes.CreateDraftAsync(dto, userId, ct);
        return result.IsSuccess ? StatusCode(201, result.Value) : this.ToActionResult(result);
    }

    [Authorize(Roles = AppRoles.Admin)]
    [HttpPost("{id:guid}/publish")]
    public Task<IActionResult> Publish(Guid id, CancellationToken ct) => Change(id, RecipeStatus.Published, ct);
    [Authorize(Roles = AppRoles.Admin)]
    [HttpPost("{id:guid}/unpublish")]
    public Task<IActionResult> Unpublish(Guid id, CancellationToken ct) => Change(id, RecipeStatus.Draft, ct);
    private async Task<IActionResult> Change(Guid id, RecipeStatus status, CancellationToken ct)
    {
        var result = await recipes.ChangeStatusAsync(id, status, ct);
        return result.IsSuccess ? NoContent() : this.ToActionResult(result);
    }
}
