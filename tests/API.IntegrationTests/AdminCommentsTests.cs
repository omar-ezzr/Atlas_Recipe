using System.Net;
using System.Net.Http.Json;
using Core.Application.Common;
using Core.Application.DTO.Admin;
using Core.Domain.Constants;
using Core.Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace API.IntegrationTests;

public sealed class AdminCommentsTests(RecipeApiFactory factory) : IClassFixture<RecipeApiFactory>
{
    [Fact]
    public async Task Comments_filter_sort_and_paginate_in_the_database()
    {
        var recipeId = await factory.CreateRecipeAsync(factory.AdminId);
        var otherRecipeId = await factory.CreateRecipeAsync(factory.AdminId);
        var marker = $"filter{Guid.NewGuid():N}";
        var italianCuisineId = Guid.NewGuid();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var recipe = await db.Recipies.SingleAsync(r => r.Id == recipeId);
            recipe.Title = $"{marker} stew";
            var other = await db.Recipies.SingleAsync(r => r.Id == otherRecipeId);
            other.Title = $"{marker} soup";
            db.Cuisines.Add(new Cuisine { Id = italianCuisineId, Name = "Italian", Slug = $"italian-{marker}", CountryCode = "IT" });
            other.CuisineId = italianCuisineId;
            (await db.Users.SingleAsync(u => u.Id == factory.UserId)).CountryCode = "IT";
            for (var i = 0; i < 25; i++)
                db.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), RecipeId = recipeId, UserId = factory.UserId, Content = $"{marker} tasty {i:D2}", CreatedAt = new DateTime(2025, 5, 10, 0, i, 0, DateTimeKind.Utc) });
            db.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), RecipeId = otherRecipeId, UserId = factory.AdminId, Content = $"{marker} other", CreatedAt = new DateTime(2025, 5, 10, 23, 59, 59, DateTimeKind.Utc) });
            db.RecipeComments.Add(new RecipeComment { Id = Guid.NewGuid(), RecipeId = otherRecipeId, UserId = factory.AdminId, Content = $"{marker} next day", CreatedAt = new DateTime(2025, 5, 11, 0, 0, 0, DateTimeKind.Utc) });
            await db.SaveChangesAsync();
        }
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        async Task<PagedResult<AdminCommentListItemDto>> Get(string query) => (await admin.GetFromJsonAsync<PagedResult<AdminCommentListItemDto>>("/api/admin/comments?" + query))!;
        var content = await Get($"search={marker}%20tasty&pageSize=10&sortBy=oldest");
        Assert.Equal(25, content.Total);
        Assert.Equal(3, content.TotalPages);
        Assert.Equal(10, content.Items.Count);
        Assert.EndsWith("00", content.Items.First().Content);
        var page2 = await Get($"search={marker}%20tasty&page=2&pageSize=10&sortBy=oldest");
        Assert.EndsWith("10", page2.Items.First().Content);
        Assert.DoesNotContain(page2.Items, c => c.Id == content.Items.First().Id);
        var newest = await Get($"search={marker}%20tasty&pageSize=10&sortBy=newest");
        Assert.EndsWith("24", newest.Items.First().Content);
        var byAuthorSearch = await Get("search=admin&pageSize=50");
        Assert.Contains(byAuthorSearch.Items, c => c.Content == $"{marker} other");
        var byRecipeSearch = await Get($"search={marker}%20stew&pageSize=50");
        Assert.Equal(25, byRecipeSearch.Total);
        var combined = await Get($"search={marker}&author=admin&recipe=soup&from=2025-05-10&to=2025-05-10&pageSize=50");
        Assert.Equal(1, combined.Total);
        Assert.Equal($"{marker} other", Assert.Single(combined.Items).Content);
        var range = await Get($"search={marker}&from=2025-05-10&to=2025-05-10&pageSize=50");
        Assert.Equal(26, range.Total);
        Assert.Contains(range.Items, c => c.Content == $"{marker} other");
        Assert.DoesNotContain(range.Items, c => c.Content == $"{marker} next day");

        var user = await Get($"search={marker}&userSearch=user&pageSize=50");
        Assert.Equal(25, user.Total);
        var comment = await Get($"commentSearch={marker}%20other");
        Assert.Equal(1, comment.Total);
        var from = await Get($"search={marker}&dateFrom=2025-05-11");
        Assert.Equal(1, from.Total);
        var to = await Get($"search={marker}&dateTo=2025-05-10&pageSize=50");
        Assert.Equal(26, to.Total);
        var cuisine = await Get($"search={marker}&cuisineId={italianCuisineId}");
        Assert.Equal(2, cuisine.Total);
        Assert.All(cuisine.Items, c => { Assert.Equal("Italian", c.CuisineName); Assert.Equal("IT", c.CountryCode); });
        var country = await Get($"search={marker}&countryCode=MA&pageSize=50");
        Assert.Equal(25, country.Total); // The comment author's profile country is IT; the recipe cuisine is MA.
        var advanced = await Get($"userSearch=admin&commentSearch={marker}&dateFrom=2025-05-10&dateTo=2025-05-10&cuisineId={italianCuisineId}&countryCode=IT&pageSize=10");
        Assert.Equal(1, advanced.Total);
        Assert.Equal($"{marker} other", Assert.Single(advanced.Items).Content);
        var noMatch = await Get($"search={marker}&cuisineId={italianCuisineId}&countryCode=MA");
        Assert.Equal(0, noMatch.Total);
        Assert.Empty(noMatch.Items);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/comments/{Assert.Single(advanced.Items).Id}")).StatusCode);
        var afterDelete = await Get($"userSearch=admin&commentSearch={marker}&dateFrom=2025-05-10&dateTo=2025-05-10&cuisineId={italianCuisineId}&countryCode=IT&pageSize=10");
        Assert.Equal(0, afterDelete.Total);
    }

    [Fact]
    public async Task Operator_can_list_and_delete_others_comments_but_cannot_edit_them()
    {
        var recipeId = await factory.CreateRecipeAsync(factory.AdminId);
        var commentId = Guid.NewGuid();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.RecipeComments.Add(new RecipeComment { Id = commentId, RecipeId = recipeId, UserId = factory.UserId, Content = "Moderation test", CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var op = factory.CreateClientForRole(AppRoles.Operator);
        using var user = factory.CreateClientForRole(AppRoles.User);
        Assert.Equal(HttpStatusCode.OK, (await op.GetAsync("/api/admin/comments?commentSearch=Moderation%20test&pageSize=1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PutAsJsonAsync($"/api/comments/{commentId}", new { content = "Edited" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync("/api/admin/comments")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await op.DeleteAsync($"/api/comments/{commentId}")).StatusCode);
    }

    [Fact]
    public async Task Operator_cannot_list_or_moderate_another_cuisine()
    {
        var recipeId = await factory.CreateRecipeAsync(factory.AdminId);
        var italianId = Guid.NewGuid();
        var commentId = Guid.NewGuid();
        var ratingId = Guid.NewGuid();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Cuisines.Add(new Cuisine { Id = italianId, Name = "Italian", Slug = $"italian-{italianId:N}", CountryCode = "IT" });
            (await db.Recipies.SingleAsync(r => r.Id == recipeId)).CuisineId = italianId;
            db.RecipeComments.Add(new RecipeComment { Id = commentId, RecipeId = recipeId, UserId = factory.UserId, Content = "Foreign cuisine", CreatedAt = DateTime.UtcNow });
            db.RecipeReviews.Add(new RecipeReview { Id = ratingId, RecipeId = recipeId, UserId = factory.UserId, Rating = 4, CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }
        using var op = factory.CreateClientForRole(AppRoles.Operator);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.GetAsync($"/api/admin/comments?cuisineId={italianId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.GetAsync($"/api/admin/reviews?cuisineId={italianId}")).StatusCode);
        var comments = await op.GetFromJsonAsync<PagedResult<AdminCommentListItemDto>>("/api/admin/comments?commentSearch=Foreign%20cuisine");
        Assert.Empty(comments!.Items);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.DeleteAsync($"/api/comments/{commentId}")).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, (await op.DeleteAsync($"/api/reviews/{ratingId}")).StatusCode);
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/comments/{commentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.DeleteAsync($"/api/reviews/{ratingId}")).StatusCode);
    }

    [Fact]
    public async Task Comments_validate_query_and_require_admin()
    {
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        using var user = factory.CreateClientForRole(AppRoles.User);
        using var anonymous = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/admin/comments")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync("/api/admin/comments")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/comments?from=2025-05-11&to=2025-05-10")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/comments?dateFrom=2025-05-11&dateTo=2025-05-10")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/comments?cuisineId=not-a-guid")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/comments?cuisineId=00000000-0000-0000-0000-000000000000")).StatusCode);
        var clamped = await admin.GetFromJsonAsync<PagedResult<AdminCommentListItemDto>>("/api/admin/comments?pageSize=101");
        Assert.Equal(100, clamped!.PageSize);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync("/api/admin/comments?sortBy=unknown")).StatusCode);
    }
}
