using Core.Application.DTO.Admin;
using API.Extensions;
using Core.Application.Interfaces.Services;
using Core.Domain.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
namespace API.Controller;
[ApiController, Route("api/admin")]
public sealed class AdminModerationController(IAdminModerationService moderation, ICuisineOperatorAccess access) : ControllerBase
{
 [Authorize(Roles = AppRoles.Admin)]
 [HttpGet("recipes")] public async Task<IActionResult> Recipes([FromQuery] AdminListQuery query, CancellationToken ct) => Ok(await moderation.GetRecipesAsync(query, ct));
 [Authorize(Roles = AppRoles.ContentStaff)]
 [HttpGet("comments")]
 public async Task<IActionResult> Comments([FromQuery] AdminCommentQuery query, CancellationToken ct)
 {
     if (User.IsInRole(AppRoles.Operator))
     {
         if (!User.TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem();
         var assigned = await access.GetCuisineIdAsync(userId, ct);
         if (!assigned.HasValue || (query.CuisineId.HasValue && query.CuisineId != assigned)) return Forbid();
         query.CuisineId = assigned;
     }
     if (query.Page < 1 || query.PageSize < 1 || query.CuisineId == Guid.Empty ||
         query.From > query.To || query.DateFrom > query.DateTo || query.From > query.DateTo || query.DateFrom > query.To ||
         (query.SortBy != "newest" && query.SortBy != "oldest"))
         return BadRequest(new { message = "Invalid pagination, date range, or sort order." });
     query.PageSize = Math.Min(query.PageSize, 100);
     if (((long)query.Page - 1) * query.PageSize > int.MaxValue)
         return BadRequest(new { message = "Invalid pagination." });
     return Ok(await moderation.GetCommentsAsync(query, ct));
 }
 [Authorize(Roles = AppRoles.ContentStaff)]
 [HttpGet("reviews")]
 public async Task<IActionResult> Reviews([FromQuery] AdminReviewQuery query, CancellationToken ct)
 {
     if (User.IsInRole(AppRoles.Operator))
     {
         if (!User.TryGetCurrentUserId(out var userId)) return this.UnauthorizedIdentityProblem();
         var assigned = await access.GetCuisineIdAsync(userId, ct);
         if (!assigned.HasValue || (query.CuisineId.HasValue && query.CuisineId != assigned)) return Forbid();
         query.CuisineId = assigned;
     }
     if (query.Page < 1 || query.PageSize < 1 || query.CuisineId == Guid.Empty || query.DateFrom > query.DateTo || query.Rating is < 1 or > 5)
         return BadRequest(new { message = "Invalid pagination or filter." });
     query.PageSize = Math.Min(query.PageSize, 100);
     if (((long)query.Page - 1) * query.PageSize > int.MaxValue) return BadRequest(new { message = "Invalid pagination." });
     return Ok(await moderation.GetReviewsAsync(query, ct));
 }
}
