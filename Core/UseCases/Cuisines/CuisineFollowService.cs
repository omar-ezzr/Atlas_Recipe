using Core.Common;
using Core.DTO.Cuisines;
using Core.DTO.Social;
using Core.Interfaces.Repositories;
using Core.Interfaces.Services;

namespace Core.UseCases.Cuisines;

public sealed class CuisineFollowService(ICuisineFollowRepository repository) : ICuisineFollowService
{
    public async Task<ServiceResult> FollowAsync(Guid userId, Guid cuisineId, CancellationToken ct)
    {
        if (!await repository.IsActiveAsync(cuisineId, ct))
            return ServiceResult.Failure("Active cuisine not found.", ServiceErrorType.NotFound);
        if (!await repository.ExistsAsync(userId, cuisineId, ct))
            await repository.AddAsync(userId, cuisineId, ct);
        return ServiceResult.Success();
    }
    public Task UnfollowAsync(Guid userId, Guid cuisineId, CancellationToken ct) => repository.RemoveAsync(userId, cuisineId, ct);
    public Task<List<CuisineDto>> GetFollowingAsync(Guid userId, CancellationToken ct) => repository.GetFollowingAsync(userId, ct);
    public async Task<ServiceResult<FollowStatusDto>> GetStatusAsync(Guid userId, Guid cuisineId, CancellationToken ct)
    {
        if (!await repository.IsActiveAsync(cuisineId, ct))
            return ServiceResult<FollowStatusDto>.Failure("Active cuisine not found.", ServiceErrorType.NotFound);
        return ServiceResult<FollowStatusDto>.Success(new FollowStatusDto { IsFollowing = await repository.ExistsAsync(userId, cuisineId, ct) });
    }
}
