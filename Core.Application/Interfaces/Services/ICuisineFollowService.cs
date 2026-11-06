using Core.Application.Common;
using Core.Application.DTO.Cuisines;
using Core.Application.DTO.Social;
namespace Core.Application.Interfaces.Services;

public interface ICuisineFollowService
{
    Task<ServiceResult> FollowAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task UnfollowAsync(Guid userId, Guid cuisineId, CancellationToken ct);
    Task<List<CuisineDto>> GetFollowingAsync(Guid userId, CancellationToken ct);
    Task<ServiceResult<FollowStatusDto>> GetStatusAsync(Guid userId, Guid cuisineId, CancellationToken ct);
}
