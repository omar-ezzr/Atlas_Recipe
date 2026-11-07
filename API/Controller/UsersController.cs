using API.Extensions;
using Core.Application.DTO;
using Core.Application.DTO.Users;
using Core.Application.Interfaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controller;

[ApiController]
[Route("api/users")]
public sealed class UsersController : ControllerBase
{
    private readonly IUserProfileService _profileService;

    public UsersController(IUserProfileService profileService)
    {
        _profileService = profileService;
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var result = await _profileService.GetPublicProfileAsync(id, cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToActionResult(result);
    }

    [HttpGet("{id:guid}/recipes")]
    public async Task<IActionResult> GetRecipes(Guid id, [FromQuery] RecipeQueryParams parameters, CancellationToken cancellationToken)
    {
        var result = await _profileService.GetUserRecipesAsync(id, parameters, cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToActionResult(result);
    }

    [Authorize]
    [HttpGet("me/profile")]
    public async Task<IActionResult> GetMe(CancellationToken cancellationToken)
    {
        if (!User.TryGetCurrentUserId(out var currentUserId))
        {
            return this.UnauthorizedIdentityProblem();
        }

        var result = await _profileService.GetPublicProfileAsync(currentUserId, cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToActionResult(result);
    }

    [Authorize]
    [HttpGet("me/{activity:regex(^(liked|saved)-recipes$)}")]
    public async Task<IActionResult> GetActivity(string activity, [FromQuery] int page = 1, [FromQuery] int pageSize = 12, CancellationToken cancellationToken = default)
    {
        if (!User.TryGetCurrentUserId(out var currentUserId)) return this.UnauthorizedIdentityProblem();
        return Ok(await _profileService.GetActivityRecipesAsync(currentUserId, activity == "liked-recipes", page, pageSize, cancellationToken));
    }

    [Authorize]
    [HttpGet("me/following")]
    public async Task<IActionResult> GetFollowing([FromQuery] int page = 1, [FromQuery] int pageSize = 12, CancellationToken cancellationToken = default)
    {
        if (!User.TryGetCurrentUserId(out var currentUserId)) return this.UnauthorizedIdentityProblem();
        return Ok(await _profileService.GetFollowingAsync(currentUserId, page, pageSize, cancellationToken));
    }

    [Authorize]
    [HttpPut("me/profile")]
    public async Task<IActionResult> UpdateMe([FromBody] UpdatePublicUserProfileDto dto, CancellationToken cancellationToken)
    {
        if (!User.TryGetCurrentUserId(out var currentUserId))
        {
            return this.UnauthorizedIdentityProblem();
        }

        var result = await _profileService.UpdateCurrentProfileAsync(currentUserId, dto, cancellationToken);
        return result.IsSuccess ? Ok(result.Value) : this.ToActionResult(result);
    }

}
