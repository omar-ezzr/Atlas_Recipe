using Core.Domain.Enums;
using Core.Application.DTO.Cuisines;
using Core.Application.Interfaces.Repositories;
using Core.Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public sealed class CuisineFollowRepository(AppDbContext context) : ICuisineFollowRepository
{
    public Task<bool> IsActiveAsync(Guid cuisineId, CancellationToken ct) => context.Cuisines.AsNoTracking().AnyAsync(c => c.Id == cuisineId && c.IsActive, ct);
    public Task<bool> ExistsAsync(Guid userId, Guid cuisineId, CancellationToken ct) => context.UserCuisineFollows.AsNoTracking().AnyAsync(f => f.UserId == userId && f.CuisineId == cuisineId, ct);
    public async Task AddAsync(Guid userId, Guid cuisineId, CancellationToken ct)
    {
        var follow = new UserCuisineFollow { UserId = userId, CuisineId = cuisineId };
        context.UserCuisineFollows.Add(follow);
        try { await context.SaveChangesAsync(ct); }
        catch (DbUpdateException)
        {
            context.Entry(follow).State = EntityState.Detached;
            if (!await ExistsAsync(userId, cuisineId, ct)) throw;
        }
    }
    public async Task RemoveAsync(Guid userId, Guid cuisineId, CancellationToken ct)
    {
        var follow = await context.UserCuisineFollows.FindAsync([userId, cuisineId], ct);
        if (follow is null) return;
        context.UserCuisineFollows.Remove(follow);
        await context.SaveChangesAsync(ct);
    }
    public Task<List<CuisineDto>> GetFollowingAsync(Guid userId, CancellationToken ct) => context.UserCuisineFollows.AsNoTracking()
        .Where(f => f.UserId == userId)
        .OrderBy(f => f.Cuisine.Name).ThenBy(f => f.Cuisine.Id)
        .Select(f => new CuisineDto { Id = f.Cuisine.Id, Name = f.Cuisine.Name, Slug = f.Cuisine.Slug,
            Description = f.Cuisine.Description, CountryCode = f.Cuisine.CountryCode, ImageUrl = f.Cuisine.ImageUrl,
            IsActive = f.Cuisine.IsActive, CreatedAt = f.Cuisine.CreatedAt,
            RegionCount = f.Cuisine.Regions.Count, RecipeCount = f.Cuisine.Recipes.Count(r => r.Status == RecipeStatus.Published) })
        .ToListAsync(ct);
}
