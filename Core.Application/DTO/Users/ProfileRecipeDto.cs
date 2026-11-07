namespace Core.Application.DTO.Users;

public sealed class ProfileRecipeDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string CuisineName { get; init; } = string.Empty;
    public string? ImageUrl { get; init; }
}
