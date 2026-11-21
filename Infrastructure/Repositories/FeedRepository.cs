using Core.Domain.Enums;
using Core.Application.Common;
using Core.Application.DTO.Social;
using Core.Application.DTO.Users;
using Core.Application.Interfaces.Repositories;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public sealed class FeedRepository(AppDbContext context) : IFeedRepository
{
    public async Task<PagedResult<FeedRecipeDto>> GetPersonalizedFeedAsync(
        Guid currentUserId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = pageSize < 1 ? 10 : Math.Min(pageSize, 50);
        var now = DateTime.UtcNow;
        var interestCutoff = now.AddDays(-180);

        // One row per action, except comments, which count once per recipe.
        var saves = context.FavoriteRecipes.AsNoTracking()
            .Where(x => x.UserId == currentUserId && x.CreatedAt >= interestCutoff && x.CreatedAt <= now)
            .Select(x => new { x.Recipe.CategoryId, Weight = 5 });
        var ratings = context.RecipeReviews.AsNoTracking()
            .Where(x => x.UserId == currentUserId && x.Rating >= 4 && (x.UpdatedAt ?? x.CreatedAt) >= interestCutoff && (x.UpdatedAt ?? x.CreatedAt) <= now)
            .Select(x => new { x.Recipe.CategoryId, Weight = 4 });
        var likes = context.RecipeLikes.AsNoTracking()
            .Where(x => x.UserId == currentUserId && x.CreatedAt >= interestCutoff && x.CreatedAt <= now)
            .Select(x => new { x.Recipe.CategoryId, Weight = 3 });
        var comments = context.RecipeComments.AsNoTracking()
            .Where(x => x.UserId == currentUserId && x.CreatedAt >= interestCutoff && x.CreatedAt <= now)
            .Select(x => new { x.RecipeId, x.Recipe.CategoryId }).Distinct()
            .Select(x => new { x.CategoryId, Weight = 1 });

        var topCategories = await saves.Concat(ratings).Concat(likes).Concat(comments)
            .GroupBy(x => x.CategoryId)
            .Select(group => new { CategoryId = group.Key, Weight = group.Sum(x => x.Weight) })
            .OrderByDescending(x => x.Weight).ThenBy(x => x.CategoryId)
            .Take(3).Select(x => x.CategoryId).ToListAsync(cancellationToken);
        Guid? first = topCategories.Count > 0 ? topCategories[0] : null;
        Guid? second = topCategories.Count > 1 ? topCategories[1] : null;
        Guid? third = topCategories.Count > 2 ? topCategories[2] : null;
        var followedCuisineIds = context.UserCuisineFollows.AsNoTracking()
            .Where(follow => follow.UserId == currentUserId).Select(follow => follow.CuisineId);

        var published = context.Recipies.AsNoTracking().Where(recipe => recipe.Status == RecipeStatus.Published);
        var total = await published.CountAsync(cancellationToken);
        var offset = ((long)page - 1) * pageSize;
        if (offset >= total)
            return new PagedResult<FeedRecipeDto> { Items = [], Total = total, Page = page, PageSize = pageSize, TotalPages = (int)Math.Ceiling(total / (double)pageSize) };

        var threeDays = now.AddDays(-3);
        var fourteenDays = now.AddDays(-14);
        var sixtyDays = now.AddDays(-60);
        var candidates = published.Select(recipe => new
        {
            Recipe = recipe,
            Following = followedCuisineIds.Contains(recipe.CuisineId),
            Likes = context.RecipeLikes.Where(x => x.RecipeId == recipe.Id).Select(x => x.UserId).Distinct().Count(),
            Commenters = context.RecipeComments.Where(x => x.RecipeId == recipe.Id).Select(x => x.UserId).Distinct().Count(),
            Favorites = context.FavoriteRecipes.Where(x => x.RecipeId == recipe.Id).Select(x => x.UserId).Distinct().Count(),
            PositiveRatings = context.RecipeReviews.Where(x => x.RecipeId == recipe.Id && x.Rating >= 4).Select(x => x.UserId).Distinct().Count()
        });
        var ranked = candidates.Select(x => new
        {
            x.Recipe, x.Following,
            Score = (first.HasValue && x.Recipe.CategoryId == first.Value ? 40 : second.HasValue && x.Recipe.CategoryId == second.Value ? 25 : third.HasValue && x.Recipe.CategoryId == third.Value ? 12 : 0)
                + (x.Following ? 20 : 0)
                + (x.Recipe.CreatedAt >= threeDays ? 25 : x.Recipe.CreatedAt >= fourteenDays ? 15 : x.Recipe.CreatedAt >= sixtyDays ? 7 : 0)
                + (x.Likes > 5 ? 5 : x.Likes)
                + (x.Commenters > 5 ? 5 : x.Commenters)
                + (x.Favorites > 5 ? 5 : x.Favorites)
                + (x.PositiveRatings > 5 ? 5 : x.PositiveRatings)
        });
        var items = await ranked.OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.Recipe.CreatedAt).ThenByDescending(x => x.Recipe.Id)
            .Skip((int)offset).Take(pageSize)
            .Select(x => new FeedRecipeDto
            {
                Id = x.Recipe.Id,
                Title = x.Recipe.Title,
                Description = x.Recipe.Description,
                ImageUrl = x.Recipe.ImageUrl,
                PreparationTimeMinutes = x.Recipe.PreparationTimeMinutes,
                Difficulty = x.Recipe.Difficulty,
                CreatedAt = x.Recipe.CreatedAt,
                Author = new AuthorDto { Id = x.Recipe.UserId, DisplayName = x.Recipe.User.DisplayName, AvatarUrl = x.Recipe.User.AvatarUrl },
                Cuisine = new NamedSummaryDto { Id = x.Recipe.CuisineId, Name = x.Recipe.Cuisine.Name },
                Category = new NamedSummaryDto { Id = x.Recipe.CategoryId, Name = x.Recipe.Category.Name },
                IsFollowingCuisine = x.Following,
                Region = x.Recipe.Region == null ? null : new NamedSummaryDto { Id = x.Recipe.Region.Id, Name = x.Recipe.Region.Name },
                IsTraditional = x.Recipe.IsTraditional,
                LikeCount = context.RecipeLikes.Count(like => like.RecipeId == x.Recipe.Id),
                CommentCount = context.RecipeComments.Count(comment => comment.RecipeId == x.Recipe.Id),
                IsLikedByCurrentUser = context.RecipeLikes.Any(like => like.RecipeId == x.Recipe.Id && like.UserId == currentUserId),
                IsFavoriteByCurrentUser = context.FavoriteRecipes.Any(favorite => favorite.RecipeId == x.Recipe.Id && favorite.UserId == currentUserId)
            }).ToListAsync(cancellationToken);

        return new PagedResult<FeedRecipeDto> { Items = items, Total = total, Page = page, PageSize = pageSize, TotalPages = (int)Math.Ceiling(total / (double)pageSize) };
    }
}
