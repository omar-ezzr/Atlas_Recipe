using Core.Application.Common;

namespace Core.Application.DTO.Admin;

public class AdminListQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public string? UserSearch { get; set; }
    public string? CommentSearch { get; set; }
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
    public Guid? CuisineId { get; set; }
    public string? CountryCode { get; set; }
}

public sealed class AdminCommentQuery : AdminListQuery
{
    public string? Author { get; set; }
    public string? Recipe { get; set; }
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    public string SortBy { get; set; } = "newest";
}

public sealed class AdminReviewQuery : AdminListQuery
{
    public int? Rating { get; set; }
}

public sealed class AdminRecipeListItemDto { public Guid Id { get; init; } public required string Title { get; init; } public required string Author { get; init; } public required string Category { get; init; } public required string Cuisine { get; init; } public DateTime CreatedAt { get; init; } }
public sealed class AdminCommentListItemDto { public Guid Id { get; init; } public Guid RecipeId { get; init; } public required string Content { get; init; } public required string Author { get; init; } public required string RecipeTitle { get; init; } public required string CuisineName { get; init; } public required string CountryCode { get; init; } public DateTime CreatedAt { get; init; } }
public sealed class AdminReviewListItemDto { public Guid Id { get; init; } public Guid RecipeId { get; init; } public int Rating { get; init; } public required string Author { get; init; } public required string RecipeTitle { get; init; } public required string CuisineName { get; init; } public required string CountryCode { get; init; } public DateTime CreatedAt { get; init; } }
