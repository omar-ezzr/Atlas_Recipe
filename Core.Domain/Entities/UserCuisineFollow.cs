namespace Core.Domain.Entities;

public sealed class UserCuisineFollow
{
    public Guid UserId { get; set; }
    public Users User { get; set; } = null!;
    public Guid CuisineId { get; set; }
    public Cuisine Cuisine { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
