using System.Net;
using System.Net.Http.Json;
using Core.Common;
using Core.DTO.Users;
using Core.DTO.Cuisines;
using Core.Constants;
using Infrastructure.Persistence;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace API.IntegrationTests;

public sealed class PublicDiscoveryTests(RecipeApiFactory factory) : IClassFixture<RecipeApiFactory>
{
    [Fact]
    public async Task Public_reads_and_private_actions_have_separate_authorization()
    {
        var id = await factory.CreateRecipeAsync(factory.AdminId);
        using var guest = factory.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await guest.GetAsync("/api/recipes/paged")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await guest.GetAsync($"/api/recipes/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await guest.GetAsync("/api/cuisines")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await guest.GetAsync($"/api/users/{factory.AdminId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync($"/api/recipes/{Guid.NewGuid()}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.PostAsync($"/api/recipes/{id}/likes", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.PostAsync($"/api/favorites/{id}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.PostAsync($"/api/cuisines/{factory.CuisineId}/follow", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.PostAsJsonAsync($"/api/recipes/{id}/comments", new { content = "Hi" })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/users/me/liked-recipes")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/users/me/saved-recipes")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/users/me/following")).StatusCode);
    }

    [Fact]
    public async Task Activity_is_private_and_paginated()
    {
        var first = await factory.CreateRecipeAsync(factory.AdminId);
        var second = await factory.CreateRecipeAsync(factory.AdminId);
        using var user = factory.CreateClientForRole(AppRoles.User);
        using var other = factory.CreateClientForRole(AppRoles.Operator);
        Assert.Equal(HttpStatusCode.OK, (await user.PostAsync($"/api/recipes/{first}/likes", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await user.PostAsync($"/api/recipes/{second}/likes", null)).StatusCode);
        Assert.True((await user.PostAsync($"/api/favorites/{first}", null)).IsSuccessStatusCode);
        var liked = await user.GetFromJsonAsync<PagedResult<ProfileRecipeDto>>("/api/users/me/liked-recipes?page=1&pageSize=1");
        Assert.Equal(2, liked!.Total);
        Assert.Single(liked.Items);
        Assert.Equal(2, liked.TotalPages);
        var otherLikes = await other.GetFromJsonAsync<PagedResult<ProfileRecipeDto>>("/api/users/me/liked-recipes");
        Assert.Empty(otherLikes!.Items);
        var saved = await user.GetFromJsonAsync<PagedResult<ProfileRecipeDto>>("/api/users/me/saved-recipes");
        Assert.Contains(saved!.Items, item => item.Id == first);
        var otherSaved = await other.GetFromJsonAsync<PagedResult<ProfileRecipeDto>>("/api/users/me/saved-recipes");
        Assert.Empty(otherSaved!.Items);
        Assert.True((await user.PostAsync($"/api/cuisines/{factory.CuisineId}/follow", null)).IsSuccessStatusCode);
        var following = await user.GetFromJsonAsync<PagedResult<CuisineDto>>("/api/users/me/following?page=1&pageSize=1");
        Assert.Contains(following!.Items, item => item.Id == factory.CuisineId);
        var otherFollowing = await other.GetFromJsonAsync<PagedResult<CuisineDto>>("/api/users/me/following");
        Assert.Empty(otherFollowing!.Items);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync("/api/admin/users")).StatusCode);
    }

    [Fact]
    public async Task Preview_html_is_recipe_specific_and_missing_recipe_is_not_found()
    {
        var first = await factory.CreateRecipeAsync(factory.AdminId);
        var second = await factory.CreateRecipeAsync(factory.AdminId);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var firstRecipe = await db.Recipies.FindAsync(first);
            var secondRecipe = await db.Recipies.FindAsync(second);
            firstRecipe!.Title = "Soup <one>";
            firstRecipe.Description = "First description";
            firstRecipe.ImageUrl = "/images/recipes/one.webp";
            secondRecipe!.Title = "Soup two";
            secondRecipe.Description = "Second description";
            secondRecipe.ImageUrl = "/images/recipes/two.webp";
            await db.SaveChangesAsync();
        }
        using var guest = factory.CreateClient();
        var firstHtml = await guest.GetStringAsync($"/api/recipe-preview/{first}");
        var secondHtml = await guest.GetStringAsync($"/api/recipe-preview/{second}");
        Assert.Contains($"https://recepie.example/recipes/{first}", firstHtml);
        Assert.DoesNotContain(second.ToString(), firstHtml);
        Assert.Contains($"https://recepie.example/recipes/{second}", secondHtml);
        Assert.Contains("Soup &lt;one&gt;", firstHtml);
        Assert.Contains("First description", firstHtml);
        Assert.Contains("https://recepie.example/images/recipes/one.webp", firstHtml);
        Assert.Contains("Soup two", secondHtml);
        Assert.Contains("Second description", secondHtml);
        Assert.Contains("https://recepie.example/images/recipes/two.webp", secondHtml);
        Assert.Contains("property=\"og:image\"", firstHtml);
        Assert.Contains("name=\"description\"", firstHtml);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync($"/api/recipe-preview/{Guid.NewGuid()}")).StatusCode);
    }

    [Fact]
    public async Task Preview_html_encodes_xss_payloads_rejects_image_traversal_and_requires_https_origin_in_production()
    {
        var id = await factory.CreateRecipeAsync(factory.AdminId);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var recipe = await db.Recipies.FindAsync(id);
            recipe!.Title = "\"><script>alert(1)</script>";
            recipe.Description = "' onload='alert(2)' <img src=x onerror=alert(3)>";
            recipe.ImageUrl = "/images/../admin/secret.png";
            await db.SaveChangesAsync();
        }

        using var guest = factory.CreateClient();
        var response = await guest.GetAsync($"/api/recipe-preview/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("default-src 'none'", response.Headers.GetValues("Content-Security-Policy").Single());

        var html = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("<script>", html, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("<img", html, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("&lt;script&gt;alert(1)&lt;/script&gt;", html);
        Assert.Contains("https://recepie.example/assets/recipe-placeholder.webp", html);
        Assert.DoesNotContain("secret.png", html);

        using var insecureOriginApp = factory.WithWebHostBuilder(builder =>
            builder.ConfigureAppConfiguration((_, config) =>
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["PublicAppOrigin"] = "http://recepie.example"
                })));
        using var insecureGuest = insecureOriginApp.CreateClient();
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await insecureGuest.GetAsync($"/api/recipe-preview/{id}")).StatusCode);
    }
}
