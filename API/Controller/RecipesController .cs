using Core.Application.DTO.Recipe;
using Core.Application.DTO;
using Core.Application.Interfaces.Services;
using Core.Domain.Constants;
using Core.Domain.Enums;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using API.Extensions;
namespace API.Controllers;

[ApiController]

[Authorize]
[Route("api/[controller]")]
public class RecipesController : ControllerBase
{
    private readonly IRecipeService _service;
    private readonly ICuisineOperatorAccess _operatorAccess;

    public RecipesController(IRecipeService service, ICuisineOperatorAccess operatorAccess)
    {
        _service = service;
        _operatorAccess = operatorAccess;
    }

    // GET: api/recipes
    [AllowAnonymous]
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var currentUserId = TryGetCurrentUserId(out var parsed) ? parsed : (Guid?)null;
        var recipes = await _service.GetPagedAsync(
            new RecipeQueryParams { Page = 1, PageSize = 100 },
            currentUserId,
            cancellationToken);

        return Ok(recipes);
    }

    [AllowAnonymous]
    [HttpGet("paged")]
    public async Task<IActionResult> GetPaged(
        [FromQuery] RecipeQueryParams parameters,
        CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(parameters.Difficulty) &&
            (!Enum.TryParse<DifficultyLevel>(parameters.Difficulty, true, out var difficulty) ||
             !Enum.IsDefined(typeof(DifficultyLevel), difficulty)))
        {
            return BadRequest(this.ApiError("validation_failed", "Difficulty must be Easy, Medium, or Hard."));
        }

        var currentUserId = TryGetCurrentUserId(out var parsed) ? parsed : (Guid?)null;
        var result = await _service.GetPagedAsync(parameters, currentUserId, cancellationToken);

        return Ok(result);
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetMine(
        [FromQuery] RecipeQueryParams parameters,
        CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
        {
            return this.UnauthorizedIdentityProblem();
        }

        if (!IsValidDifficultyFilter(parameters.Difficulty))
        {
            return BadRequest(this.ApiError("validation_failed", "Difficulty must be Easy, Medium, or Hard."));
        }

        var result = await _service.GetMineAsync(parameters, currentUserId, cancellationToken);

        return Ok(result);
    }

    // GET: api/recipes/{id}
    [AllowAnonymous]
    [HttpGet("{id}")]

    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var currentUserId = TryGetCurrentUserId(out var parsed) ? parsed : (Guid?)null;
        var recipe = await _service.GetByIdAsync(id, currentUserId, cancellationToken);

        if (recipe == null || (recipe.Status != RecipeStatus.Published && !IsAdmin() &&
            !(recipe.Status == RecipeStatus.Draft && User.IsInRole(AppRoles.Operator) && currentUserId.HasValue && recipe.Author.Id == currentUserId.Value)))
            return NotFound();

        return Ok(recipe);
    }

    // POST: api/recipes
    [Authorize(Roles = AppRoles.Admin)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateRecipeDto dto, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
        {
            return this.UnauthorizedIdentityProblem();
        }

        var result = await _service.CreateAsync(dto, currentUserId, cancellationToken);

        if (!result.IsSuccess)
            return this.ToActionResult(result, "recipe_not_found", "Recipe was not found.");

        return CreatedAtAction(nameof(GetById), new { id = result.Value!.Id }, result.Value);
    }
    [Authorize(Roles = AppRoles.ContentStaff)]

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(Guid id,[FromBody] CreateRecipeDto dto, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
        {
            return this.UnauthorizedIdentityProblem();
        }

        if (!IsAdmin())
        {
            var recipe = await _service.GetByIdAsync(id, currentUserId, cancellationToken);
            if (recipe is null) return NotFound();
            if (recipe.Author.Id != currentUserId) return Forbid();
            var cuisineId = await _operatorAccess.GetCuisineIdAsync(currentUserId, cancellationToken);
            if (dto.CuisineId != recipe.CuisineId && cuisineId != dto.CuisineId) return Forbid();
            if ((dto.VideoUrl?.Trim() ?? "") != (recipe.VideoUrl?.Trim() ?? "") && cuisineId != recipe.CuisineId) return Forbid();
        }
        var result = await _service.UpdateAsync(id, dto, currentUserId, IsAdmin(), cancellationToken, User.IsInRole(AppRoles.Operator));
        if (!result.IsSuccess)
        return this.ToActionResult(result, "recipe_not_found", "Recipe was not found.");
        return Ok(result.Value);
    }
    [Authorize(Roles = AppRoles.ContentStaff)]
    [HttpPut("{id}/video")]
    public async Task<IActionResult> UpdateVideo(Guid id, [FromBody] UpdateRecipeVideoDto dto, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId)) return this.UnauthorizedIdentityProblem();
        var recipe = await _service.GetByIdAsync(id, currentUserId, cancellationToken);
        if (recipe is null) return NotFound();
        if (!IsAdmin())
        {
            var cuisineId = await _operatorAccess.GetCuisineIdAsync(currentUserId, cancellationToken);
            if (!cuisineId.HasValue || cuisineId.Value != recipe.CuisineId) return Forbid();
        }
        var result = await _service.UpdateVideoAsync(id, dto.VideoUrl, currentUserId, cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToActionResult(result, "recipe_not_found", "Recipe was not found.");
    }

    [Authorize(Roles = AppRoles.Admin)]
    [HttpPost("{id}/media")]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<IActionResult> AddMedia(Guid id, IFormFile? file, CancellationToken cancellationToken)
    { if (!TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem(); if (file is null) return BadRequest(this.ApiError("invalid_media", "A photo file is required.")); await using var stream=file.OpenReadStream(); var result=await _service.AddMediaAsync(id,stream,file.FileName,file.ContentType,file.Length,userId,IsAdmin(),cancellationToken); return result.IsSuccess?Ok(result.Value):this.ToActionResult(result, "recipe_not_found", "Recipe was not found."); }
    [Authorize(Roles = AppRoles.Admin)]
    [HttpDelete("{id}/media/{mediaId}")]
    public async Task<IActionResult> RemoveMedia(Guid id, Guid mediaId, CancellationToken cancellationToken)
    { if (!TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem(); var result=await _service.RemoveMediaAsync(id,mediaId,userId,IsAdmin(),cancellationToken);return result.IsSuccess?NoContent():this.ToActionResult(result, "recipe_not_found", "Recipe was not found."); }
    [Authorize(Roles = AppRoles.Admin)]
    [HttpPut("{id}/media/{mediaId}/main")]
    public async Task<IActionResult> SetMainMedia(Guid id, Guid mediaId, CancellationToken cancellationToken)
    { if (!TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem(); var result=await _service.SetMainMediaAsync(id,mediaId,userId,IsAdmin(),cancellationToken);return result.IsSuccess?NoContent():this.ToActionResult(result, "recipe_not_found", "Recipe was not found."); }
    [Authorize(Roles = AppRoles.Admin)]
    [HttpPut("{id}/media/order")]
    public async Task<IActionResult> ReorderMedia(Guid id, [FromBody] ReorderRecipeMediaDto dto, CancellationToken cancellationToken)
    { if (!TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem(); var result=await _service.ReorderMediaAsync(id,dto.MediaIds,userId,IsAdmin(),cancellationToken);return result.IsSuccess?NoContent():this.ToActionResult(result, "recipe_not_found", "Recipe was not found."); }

    [Authorize(Roles = AppRoles.ContentStaff)]

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetCurrentUserId(out var currentUserId))
        {
            return this.UnauthorizedIdentityProblem();
        }

        var result = await _service.DeleteAsync(id, currentUserId, IsAdmin(), cancellationToken, User.IsInRole(AppRoles.Operator));

        if (!result.IsSuccess)
            return this.ToActionResult(result, "recipe_not_found", "Recipe was not found.");

        return NoContent();
    }

    private bool TryGetCurrentUserId(out Guid currentUserId)
    {
        return User.TryGetCurrentUserId(out currentUserId);
    }

    private bool IsAdmin() => User.IsInRole(AppRoles.Admin);

    private static bool IsValidDifficultyFilter(string? difficulty)
    {
        return string.IsNullOrWhiteSpace(difficulty)
            || (Enum.TryParse<DifficultyLevel>(difficulty, true, out var parsed)
                && Enum.IsDefined(typeof(DifficultyLevel), parsed));
    }
}
