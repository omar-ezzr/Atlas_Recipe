using Core.Common;
using Core.DTO.Cuisines;
using Core.DTO.Social;
namespace Core.Interfaces.Services;

public interface ICuisineFollowService
{
    Task<ServiceResult> FollowAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task UnfollowAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task<List<CuisineDto>> GetFollowingAsync(Guid userId, CancellationToken ct);
    Task<ServiceResult<FollowStatusDto>> GetStatusAsync(Guid userId, Guid cuisineId, CancellationToken ct);
}
