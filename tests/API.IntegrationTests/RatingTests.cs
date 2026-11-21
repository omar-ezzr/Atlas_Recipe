using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Core.Application.Common;
using Core.Application.DTO.Admin;
using Core.Application.DTO.Reviews;
using Core.Domain.Constants;
using Core.Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace API.IntegrationTests;

public sealed class RatingTests(RecipeApiFactory factory) : IClassFixture<RecipeApiFactory>
{
    [Fact]
    public async Task Star_only_ratings_validate_ownership_and_preserve_historical_text()
    {
        var recipeId = await factory.CreateRecipeAsync(factory.AdminId);
        var userIds = new List<Guid> { factory.UserId, factory.AdminId, factory.OperatorId };
        userIds.Add(await factory.CreateUserAsync($"rating-a-{Guid.NewGuid():N}@example.com", AppRoles.User));
        userIds.Add(await factory.CreateUserAsync($"rating-b-{Guid.NewGuid():N}@example.com", AppRoles.User));
        for (var i = 0; i < 5; i++)
        {
            var role = i == 1 ? AppRoles.Admin : i == 2 ? AppRoles.Operator : AppRoles.User;
            using var client = factory.CreateClientForUser(userIds[i], role);
            Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/reviews", new { recipeId, rating = i + 1 })).StatusCode);
        }
        using var owner = factory.CreateClientForUser(userIds[0], AppRoles.User);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/reviews", new { recipeId, rating = 3 })).StatusCode);
        var otherRecipe = await factory.CreateRecipeAsync(factory.AdminId);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/reviews", new { recipeId = otherRecipe, rating = 0 })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/reviews", new { recipeId = otherRecipe, rating = 6 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/reviews", new { recipeId = otherRecipe, rating = 3.5 })).StatusCode);
        using var anonymous = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PostAsJsonAsync("/api/reviews", new { recipeId = otherRecipe, rating = 3 })).StatusCode);

        var reviews = await anonymous.GetFromJsonAsync<List<ReviewDto>>($"/api/reviews/recipe/{recipeId}");
        Assert.Equal(5, reviews!.Count);
        Assert.Equal(3.0, reviews.Average(r => r.Rating));
        var review = reviews.Single(r => r.UserId == userIds[0]);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var entity = await db.RecipeReviews.SingleAsync(r => r.Id == review.Id);
            entity.Comment = "Historical private feedback";
            await db.SaveChangesAsync();
        }
        var raw = await anonymous.GetStringAsync($"/api/reviews/recipe/{recipeId}");
        using (var json = JsonDocument.Parse(raw)) Assert.All(json.RootElement.EnumerateArray(), item => Assert.False(item.TryGetProperty("comment", out _)));
        Assert.DoesNotContain("Historical private feedback", raw);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/reviews/{review.Id}", new { rating = 4 })).StatusCode);
        using var other = factory.CreateClientForUser(userIds[1], AppRoles.Admin);
        Assert.Equal(HttpStatusCode.BadRequest, (await other.PutAsJsonAsync($"/api/reviews/{review.Id}", new { rating = 2 })).StatusCode);
        using (var scope = factory.Services.CreateScope())
        {
            var entity = await scope.ServiceProvider.GetRequiredService<AppDbContext>().RecipeReviews.AsNoTracking().SingleAsync(r => r.Id == review.Id);
            Assert.Equal("Historical private feedback", entity.Comment);
            Assert.Equal(4, entity.Rating);
        }
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/admin/recipes/{recipeId}/unpublish", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.DeleteAsync($"/api/reviews/{review.Id}")).StatusCode);
    }

    [Fact]
    public async Task Operator_can_list_and_delete_others_ratings_but_cannot_change_them()
    {
        var recipeId = await factory.CreateRecipeAsync(factory.AdminId);
        var reviewId = Guid.NewGuid();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.RecipeReviews.Add(new RecipeReview { Id = reviewId, UserId = factory.UserId, RecipeId = recipeId, Rating = 4, CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var op = factory.CreateClientForRole(AppRoles.Operator);
        Assert.Equal(HttpStatusCode.OK, (await op.GetAsync("/api/admin/reviews?pageSize=1")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await op.PutAsJsonAsync($"/api/reviews/{reviewId}", new { rating = 1 })).StatusCode);
        using (var scope = factory.Services.CreateScope())
            Assert.Equal(4, (await scope.ServiceProvider.GetRequiredService<AppDbContext>().RecipeReviews.AsNoTracking().SingleAsync(r => r.Id == reviewId)).Rating);
        Assert.Equal(HttpStatusCode.OK, (await op.DeleteAsync($"/api/reviews/{reviewId}")).StatusCode);
    }

    [Fact]
    public async Task Admin_ratings_filter_and_paginate_without_exposing_review_text()
    {
        var marker = $"rating{Guid.NewGuid():N}";
        var userId = await factory.CreateUserAsync($"{marker}@example.com", AppRoles.User);
        var firstRecipe = await factory.CreateRecipeAsync(factory.AdminId);
        var secondRecipe = await factory.CreateRecipeAsync(factory.AdminId);
        var cuisineId = Guid.NewGuid();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Cuisines.Add(new Cuisine { Id = cuisineId, Name = "Italian", Slug = $"italian-{marker}", CountryCode = "IT" });
            (await db.Recipies.SingleAsync(r => r.Id == secondRecipe)).CuisineId = cuisineId;
            db.RecipeReviews.AddRange(
                new RecipeReview { Id = Guid.NewGuid(), UserId = userId, RecipeId = firstRecipe, Rating = 4, Comment = "old text", CreatedAt = new DateTime(2025, 5, 10, 23, 59, 59, DateTimeKind.Utc) },
                new RecipeReview { Id = Guid.NewGuid(), UserId = userId, RecipeId = secondRecipe, Rating = 4, CreatedAt = new DateTime(2025, 5, 11, 0, 0, 0, DateTimeKind.Utc) },
                new RecipeReview { Id = Guid.NewGuid(), UserId = factory.AdminId, RecipeId = firstRecipe, Rating = 2, CreatedAt = new DateTime(2025, 5, 10, 12, 0, 0, DateTimeKind.Utc) });
            await db.SaveChangesAsync();
        }
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        using var user = factory.CreateClientForRole(AppRoles.User);
        using var guest = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/admin/reviews")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync("/api/admin/reviews")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/reviews?rating=6")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/reviews?dateFrom=2025-05-11&dateTo=2025-05-10")).StatusCode);
        var query = $"userSearch={marker}&rating=4&countryCode=MA&dateFrom=2025-05-10&dateTo=2025-05-10";
        var filtered = await admin.GetFromJsonAsync<PagedResult<AdminReviewListItemDto>>($"/api/admin/reviews?{query}");
        Assert.Equal(1, filtered!.Total);
        Assert.Equal(firstRecipe, Assert.Single(filtered.Items).RecipeId);
        var italian = await admin.GetFromJsonAsync<PagedResult<AdminReviewListItemDto>>($"/api/admin/reviews?userSearch={marker}&cuisineId={cuisineId}&countryCode=IT");
        Assert.Equal(secondRecipe, Assert.Single(italian!.Items).RecipeId);
        var first = await admin.GetFromJsonAsync<PagedResult<AdminReviewListItemDto>>($"/api/admin/reviews?userSearch={marker}&page=1&pageSize=1");
        var second = await admin.GetFromJsonAsync<PagedResult<AdminReviewListItemDto>>($"/api/admin/reviews?userSearch={marker}&page=2&pageSize=1");
        Assert.Equal(2, first!.Total);
        Assert.Equal(2, first.TotalPages);
        Assert.NotEqual(Assert.Single(first.Items).Id, Assert.Single(second!.Items).Id);
        var raw = await admin.GetStringAsync($"/api/admin/reviews?{query}");
        Assert.DoesNotContain("old text", raw);
        Assert.DoesNotContain("\"comment\"", raw);
    }
}
