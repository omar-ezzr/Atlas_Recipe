using Core.Application.Common;
using Core.Application.DTO.Admin;
using Core.Application.Interfaces.Services;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
namespace Infrastructure.Services;
public sealed class AdminModerationService(AppDbContext context) : IAdminModerationService
{
    public Task<PagedResult<AdminRecipeListItemDto>> GetRecipesAsync(AdminListQuery q, CancellationToken ct = default) => Page<Core.Domain.Entities.Recipie, AdminRecipeListItemDto>(context.Recipies.AsNoTracking(), q, r => string.IsNullOrWhiteSpace(q.Search) || r.Title.Contains(q.Search), r => new() { Id=r.Id, Title=r.Title, Author=r.User.DisplayName, Category=r.Category.Name, Cuisine=r.Cuisine.Name, CreatedAt=r.CreatedAt }, ct);
    public async Task<PagedResult<AdminCommentListItemDto>> GetCommentsAsync(AdminCommentQuery input, CancellationToken ct = default)
    {
        var query = context.RecipeComments.AsNoTracking();
        var search = input.Search?.Trim();
        var author = input.Author?.Trim();
        var recipe = input.Recipe?.Trim();
        var userSearch = input.UserSearch?.Trim();
        var commentSearch = input.CommentSearch?.Trim();
        var countryCode = input.CountryCode?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(search))
            query = query.Where(c => c.Content.Contains(search) || c.User.DisplayName.Contains(search) || c.Recipe.Title.Contains(search));
        if (!string.IsNullOrEmpty(author)) query = query.Where(c => c.User.DisplayName.Contains(author));
        if (!string.IsNullOrEmpty(recipe)) query = query.Where(c => c.Recipe.Title.Contains(recipe));
        if (!string.IsNullOrEmpty(userSearch)) query = query.Where(c => c.User.DisplayName.Contains(userSearch));
        if (!string.IsNullOrEmpty(commentSearch)) query = query.Where(c => c.Content.Contains(commentSearch));
        if (input.CuisineId is { } cuisineId) query = query.Where(c => c.Recipe.CuisineId == cuisineId);
        if (!string.IsNullOrEmpty(countryCode)) query = query.Where(c => c.Recipe.Cuisine.CountryCode == countryCode);
        if (input.From is { } from)
        {
            var start = DateTime.SpecifyKind(from.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(c => c.CreatedAt >= start);
        }
        if (input.To is { } to && to < DateOnly.MaxValue)
        {
            var end = DateTime.SpecifyKind(to.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(c => c.CreatedAt < end);
        }
        if (input.DateFrom is { } dateFrom)
        {
            var start = DateTime.SpecifyKind(dateFrom.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(c => c.CreatedAt >= start);
        }
        if (input.DateTo is { } dateTo && dateTo < DateOnly.MaxValue)
        {
            var end = DateTime.SpecifyKind(dateTo.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(c => c.CreatedAt < end);
        }
        var total = await query.CountAsync(ct);
        var sorted = input.SortBy == "oldest"
            ? query.OrderBy(c => c.CreatedAt).ThenBy(c => c.Id)
            : query.OrderByDescending(c => c.CreatedAt).ThenByDescending(c => c.Id);
        var items = await sorted.Skip((input.Page - 1) * input.PageSize).Take(input.PageSize)
            .Select(c => new AdminCommentListItemDto { Id = c.Id, RecipeId = c.RecipeId, Content = c.Content, Author = c.User.DisplayName, RecipeTitle = c.Recipe.Title, CuisineName = c.Recipe.Cuisine.Name, CountryCode = c.Recipe.Cuisine.CountryCode, CreatedAt = c.CreatedAt })
            .ToListAsync(ct);
        return new PagedResult<AdminCommentListItemDto> { Items = items, Total = total, Page = input.Page, PageSize = input.PageSize, TotalPages = (int)Math.Ceiling(total / (double)input.PageSize) };
    }
    public async Task<PagedResult<AdminReviewListItemDto>> GetReviewsAsync(AdminReviewQuery input, CancellationToken ct = default)
    {
        var query = context.RecipeReviews.AsNoTracking();
        var search = input.Search?.Trim();
        var user = input.UserSearch?.Trim();
        var country = input.CountryCode?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(search)) query = query.Where(r => r.User.DisplayName.Contains(search) || r.Recipe.Title.Contains(search));
        if (!string.IsNullOrEmpty(user)) query = query.Where(r => r.User.DisplayName.Contains(user));
        if (input.Rating is { } rating) query = query.Where(r => r.Rating == rating);
        if (input.CuisineId is { } cuisineId) query = query.Where(r => r.Recipe.CuisineId == cuisineId);
        if (!string.IsNullOrEmpty(country)) query = query.Where(r => r.Recipe.Cuisine.CountryCode == country);
        if (input.DateFrom is { } from)
        {
            var start = DateTime.SpecifyKind(from.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(r => r.CreatedAt >= start);
        }
        if (input.DateTo is { } to && to < DateOnly.MaxValue)
        {
            var end = DateTime.SpecifyKind(to.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(r => r.CreatedAt < end);
        }
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(r => r.CreatedAt).ThenByDescending(r => r.Id)
            .Skip((input.Page - 1) * input.PageSize).Take(input.PageSize)
            .Select(r => new AdminReviewListItemDto { Id = r.Id, RecipeId = r.RecipeId, Rating = r.Rating, Author = r.User.DisplayName, RecipeTitle = r.Recipe.Title, CuisineName = r.Recipe.Cuisine.Name, CountryCode = r.Recipe.Cuisine.CountryCode, CreatedAt = r.CreatedAt })
            .ToListAsync(ct);
        return new PagedResult<AdminReviewListItemDto> { Items = items, Total = total, Page = input.Page, PageSize = input.PageSize, TotalPages = (int)Math.Ceiling(total / (double)input.PageSize) };
    }
    private static async Task<PagedResult<T>> Page<E,T>(IQueryable<E> source, AdminListQuery input, System.Linq.Expressions.Expression<Func<E,bool>> filter, System.Linq.Expressions.Expression<Func<E,T>> select, CancellationToken ct) where E:class { var page=Math.Max(1,input.Page); var size=Math.Clamp(input.PageSize,1,100); var q=source.Where(filter); var total=await q.CountAsync(ct); var items=await q.OrderByDescending(x=>EF.Property<DateTime>(x,"CreatedAt")).ThenByDescending(x=>EF.Property<Guid>(x,"Id")).Skip((page-1)*size).Take(size).Select(select).ToListAsync(ct); return new PagedResult<T>{Items=items,Total=total,Page=page,PageSize=size,TotalPages=total==0?0:(int)Math.Ceiling(total/(double)size)}; }
}
