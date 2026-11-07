using System.Text.Encodings.Web;
using Core.Application.Interfaces.Services;
using Core.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

[ApiController]
[Route("api/recipe-preview")]
public sealed class RecipePreviewController(IRecipeService recipes, IConfiguration configuration, IWebHostEnvironment environment) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken cancellationToken)
    {
        var recipe = await recipes.GetByIdAsync(id, null, cancellationToken);
        if (recipe is null || recipe.Status != RecipeStatus.Published) return NotFound();

        // Never derive public links from the request Host header.
        var configuredOrigin = configuration["PublicAppOrigin"];
        if (!Uri.TryCreate(configuredOrigin, UriKind.Absolute, out var origin) ||
            (origin.Scheme != Uri.UriSchemeHttps && !(environment.IsDevelopment() && origin.Scheme == Uri.UriSchemeHttp)) ||
            origin.AbsolutePath != "/" || !string.IsNullOrEmpty(origin.Query) || !string.IsNullOrEmpty(origin.Fragment) || !string.IsNullOrEmpty(origin.UserInfo))
            return StatusCode(503);

        var canonical = new Uri(origin, $"/recipes/{id}").AbsoluteUri;
        var imagePath = recipe.Media?.FirstOrDefault(m => m.IsMain)?.Url ?? recipe.ImageUrl;
        // Only link to publicly served local assets; never fetch remote URLs.
        var image = !string.IsNullOrWhiteSpace(imagePath) && imagePath.StartsWith("/images/", StringComparison.Ordinal) && !imagePath.StartsWith("//", StringComparison.Ordinal)
            ? new Uri(origin, imagePath).AbsoluteUri
            : new Uri(origin, "/assets/recipe-placeholder.webp").AbsoluteUri;
        var encoder = HtmlEncoder.Default;
        var title = encoder.Encode(recipe.Title);
        var description = encoder.Encode(recipe.Description ?? "");
        var url = encoder.Encode(canonical);
        var imageUrl = encoder.Encode(image);
        Response.Headers.CacheControl = "no-store";
        return Content($"""
            <!doctype html><html lang="en"><head><meta charset="utf-8">
            <title>{title} | Recepie</title><meta name="description" content="{description}">
            <link rel="canonical" href="{url}"><meta property="og:type" content="article">
            <meta property="og:title" content="{title}"><meta property="og:description" content="{description}">
            <meta property="og:image" content="{imageUrl}"><meta property="og:url" content="{url}">
            <meta property="og:site_name" content="Recepie"><meta name="twitter:card" content="summary_large_image">
            <meta name="twitter:title" content="{title}"><meta name="twitter:description" content="{description}">
            <meta name="twitter:image" content="{imageUrl}"></head><body><a href="{url}">View {title} on Recepie</a></body></html>
            """, "text/html; charset=utf-8");
    }
}
