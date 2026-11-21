using System.Net;
using System.Net.Http.Json;
using Core.Domain.Constants;
using Core.Domain.Enums;
using Core.Application.Common;
using Core.Application.DTO.Social;
using Core.Application.DTO.Admin;
using Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Infrastructure.Migrations;

namespace API.IntegrationTests;

public sealed class RecipePublicationTests(RecipeApiFactory factory) : IClassFixture<RecipeApiFactory>
{
    [Fact]
    public async Task Admin_moderation_list_has_an_unambiguous_route()
    {
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        var input = factory.CreateRecipeRequest();
        var draft = await admin.PostAsJsonAsync("/api/admin/recipes/drafts", input);
        Assert.Equal(HttpStatusCode.Created, draft.StatusCode);
        var response = await admin.GetAsync($"/api/admin/recipes?search={Uri.EscapeDataString(input.Title)}&page=1&pageSize=1");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var list = await response.Content.ReadFromJsonAsync<PagedResult<AdminRecipeListItemDto>>();
        Assert.Equal(input.Title, Assert.Single(list!.Items).Title);
    }

    [Fact]
    public async Task Publication_list_filters_status_and_paginates()
    {
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        var firstResponse = await admin.PostAsJsonAsync("/api/admin/recipes/drafts", factory.CreateRecipeRequest());
        var secondResponse = await admin.PostAsJsonAsync("/api/admin/recipes/drafts", factory.CreateRecipeRequest());
        Assert.Equal(HttpStatusCode.Created, firstResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Created, secondResponse.StatusCode);
        var first = (await firstResponse.Content.ReadFromJsonAsync<RecipieDto>())!;
        var second = (await secondResponse.Content.ReadFromJsonAsync<RecipieDto>())!;
        var publishedId = await factory.CreateRecipeAsync(factory.AdminId);

        var drafts = await admin.GetFromJsonAsync<PagedResult<RecipieDto>>("/api/admin/recipes/publication?status=Draft&page=1&pageSize=100");
        Assert.Contains(drafts!.Items, item => item.Id == first.Id);
        Assert.Contains(drafts.Items, item => item.Id == second.Id);
        Assert.All(drafts.Items, item => Assert.Equal(RecipeStatus.Draft, item.Status));
        Assert.DoesNotContain(drafts.Items, item => item.Id == publishedId);

        var published = await admin.GetFromJsonAsync<PagedResult<RecipieDto>>("/api/admin/recipes/publication?status=Published&page=1&pageSize=100");
        Assert.Contains(published!.Items, item => item.Id == publishedId);
        Assert.All(published.Items, item => Assert.Equal(RecipeStatus.Published, item.Status));
        Assert.DoesNotContain(published.Items, item => item.Id == first.Id);

        var page1 = await admin.GetFromJsonAsync<PagedResult<RecipieDto>>("/api/admin/recipes/publication?status=Draft&page=1&pageSize=1");
        var page2 = await admin.GetFromJsonAsync<PagedResult<RecipieDto>>("/api/admin/recipes/publication?status=Draft&page=2&pageSize=1");
        Assert.Equal(1, page1!.Page);
        Assert.Equal(2, page2!.Page);
        Assert.Equal(1, page1.PageSize);
        Assert.True(page1.Total >= 2);
        Assert.Equal(page1.Total, page2.Total);
        Assert.Equal(page1.Total, page1.TotalPages);
        Assert.NotEqual(Assert.Single(page1.Items).Id, Assert.Single(page2.Items).Id);
    }

    [Theory]
    [InlineData("/api/admin/recipes")]
    [InlineData("/api/admin/recipes/publication?status=Draft")]
    public async Task Admin_lists_require_admin(string url)
    {
        using var anonymous = factory.CreateClient();
        using var user = factory.CreateClientForRole(AppRoles.User);
        using var op = factory.CreateClientForRole(AppRoles.Operator);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.GetAsync(url)).StatusCode);
    }

    [Theory]
    [InlineData("Unknown")]
    [InlineData("99")]
    public async Task Publication_list_rejects_invalid_status(string status)
    {
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.GetAsync($"/api/admin/recipes/publication?status={status}")).StatusCode);
    }

    [Fact]
    public void Migration_preserves_existing_recipes_and_defaults_new_rows_to_draft()
    {
        var operations = new AddRecipePublicationStatus().UpOperations;
        var column = Assert.Single(operations.OfType<AddColumnOperation>());
        Assert.Equal(0, column.DefaultValue);
        var sql = Assert.Single(operations.OfType<SqlOperation>());
        Assert.Contains("UPDATE [Recipes] SET [Status] = 1", sql.Sql);
        Assert.DoesNotContain(operations, operation => operation is DropTableOperation or DropColumnOperation);
    }

    [Fact]
    public async Task Draft_lifecycle_requires_admin_and_hides_draft_until_published()
    {
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        using var user = factory.CreateClientForRole(AppRoles.User);
        using var op = factory.CreateClientForRole(AppRoles.Operator);
        var input = factory.CreateRecipeRequest();
        Assert.Equal(HttpStatusCode.Forbidden, (await user.PostAsJsonAsync("/api/admin/recipes/drafts", input)).StatusCode);
        var forbiddenInput = factory.CreateRecipeRequest(); forbiddenInput.CuisineId = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PostAsJsonAsync("/api/admin/recipes/drafts", forbiddenInput)).StatusCode);
        var operatorDraft = await op.PostAsJsonAsync("/api/admin/recipes/drafts", factory.CreateRecipeRequest());
        Assert.Equal(HttpStatusCode.Created, operatorDraft.StatusCode);
        var operatorRecipe = (await operatorDraft.Content.ReadFromJsonAsync<RecipieDto>())!;
        Assert.Equal(factory.OperatorId, operatorRecipe.Author.Id);
        Assert.Equal(RecipeStatus.Draft, operatorRecipe.Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PostAsync($"/api/admin/recipes/{operatorRecipe.Id}/publish", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PostAsync($"/api/admin/recipes/{operatorRecipe.Id}/unpublish", null)).StatusCode);
        var response = await admin.PostAsJsonAsync("/api/admin/recipes/drafts", input);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var draft = (await response.Content.ReadFromJsonAsync<RecipieDto>())!;
        Assert.Equal(RecipeStatus.Draft, draft.Status);
        Assert.Equal(factory.AdminId, draft.Author.Id);
        Assert.Equal(HttpStatusCode.NotFound, (await user.GetAsync($"/api/recipes/{draft.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await user.PostAsync($"/api/recipes/{draft.Id}/likes", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await user.PostAsJsonAsync($"/api/recipes/{draft.Id}/comments", new { content = "Hello" })).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, (await user.PostAsync($"/api/favorites/{draft.Id}", null)).StatusCode);
        await user.PostAsync($"/api/cuisines/{factory.CuisineId}/follow", null);
        var feed = await user.GetFromJsonAsync<PagedResult<FeedRecipeDto>>("/api/feed?page=1&pageSize=50");
        Assert.DoesNotContain(feed!.Items, r => r.Id == draft.Id);
        var page = await user.GetFromJsonAsync<PagedResult<RecipieDto>>("/api/recipes/paged?search=" + input.Title);
        Assert.Equal(0, page!.Total);
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PostAsync($"/api/admin/recipes/{draft.Id}/publish", null)).StatusCode);
        var duplicate = factory.CreateRecipeRequest(); duplicate.Title = "  " + input.Title.ToUpperInvariant() + "  ";
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/admin/recipes/drafts", duplicate)).StatusCode);
        input.Description = "Edited description";
        Assert.Equal(HttpStatusCode.OK, (await admin.PutAsJsonAsync($"/api/recipes/{draft.Id}", input)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/admin/recipes/{draft.Id}/publish", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await user.GetAsync($"/api/recipes/{draft.Id}")).StatusCode);
        feed = await user.GetFromJsonAsync<PagedResult<FeedRecipeDto>>("/api/feed?page=1&pageSize=50");
        Assert.Contains(feed!.Items, r => r.Id == draft.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsync($"/api/admin/recipes/{draft.Id}/publish", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/admin/recipes/{draft.Id}/unpublish", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await user.GetAsync($"/api/recipes/{draft.Id}")).StatusCode);
    }
    [Fact]
    public async Task Publish_revalidates_persisted_draft()
    {
        using var admin = factory.CreateClientForRole(AppRoles.Admin);
        var response = await admin.PostAsJsonAsync("/api/admin/recipes/drafts", factory.CreateRecipeRequest());
        var draft = (await response.Content.ReadFromJsonAsync<RecipieDto>())!;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var recipe = await db.Recipies.SingleAsync(r => r.Id == draft.Id);
            recipe.Description = "";
            await db.SaveChangesAsync();
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsync($"/api/admin/recipes/{draft.Id}/publish", null)).StatusCode);
    }

}
