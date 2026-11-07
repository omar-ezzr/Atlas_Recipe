using System.Net;
using System.Net.Http.Json;
using Core.Domain.Constants;
using Core.Domain.Enums;
using Core.Application.Common;
using Core.Application.DTO.Social;
using Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Infrastructure.Migrations;

namespace API.IntegrationTests;

public sealed class RecipePublicationTests(RecipeApiFactory factory) : IClassFixture<RecipeApiFactory>
{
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
        Assert.Equal(HttpStatusCode.Forbidden, (await op.PostAsJsonAsync("/api/admin/recipes/drafts", input)).StatusCode);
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
