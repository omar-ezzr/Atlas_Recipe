using Core.Application.Interfaces.Services;
using Core.Domain.Constants;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Services;

public sealed class CuisineOperatorAccess(AppDbContext context) : ICuisineOperatorAccess
{
    public Task<Guid?> GetCuisineIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
        context.Users.AsNoTracking().Where(u => u.Id == userId && u.IsActive && u.Role == AppRoles.Operator && u.AssignedCuisine != null && u.AssignedCuisine.IsActive)
            .Select(u => u.AssignedCuisineId).SingleOrDefaultAsync(cancellationToken);

    public async Task<bool> CanModerateCommentAsync(Guid userId, Guid commentId, CancellationToken cancellationToken = default)
    {
        var cuisine = await GetCuisineIdAsync(userId, cancellationToken);
        return cuisine.HasValue && await context.RecipeComments.AsNoTracking().AnyAsync(c => c.Id == commentId && c.Recipe.CuisineId == cuisine.Value, cancellationToken);
    }

    public async Task<bool> CanModerateRatingAsync(Guid userId, Guid ratingId, CancellationToken cancellationToken = default)
    {
        var cuisine = await GetCuisineIdAsync(userId, cancellationToken);
        return cuisine.HasValue && await context.RecipeReviews.AsNoTracking().AnyAsync(r => r.Id == ratingId && r.Recipe.CuisineId == cuisine.Value, cancellationToken);
    }
}
