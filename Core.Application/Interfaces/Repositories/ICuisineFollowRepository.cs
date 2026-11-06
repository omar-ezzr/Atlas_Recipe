using Core.Application.DTO.Cuisines;
namespace Core.Application.Interfaces.Repositories;

public interface ICuisineFollowRepository
{
    Task<bool> IsActiveAsync(Guid cuisineId, CancellationToken ct);
    Task<bool> ExistsAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task AddAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task RemoveAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task<List<CuisineDto>> GetFollowingAsync(Guid userId, CancellationToken ct);
}
