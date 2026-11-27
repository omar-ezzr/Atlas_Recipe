using Core.Common;
using Core.DTO.Social;

namespace Core.Interfaces.Repositories;

public interface IFeedRepository
{
    Task<PagedResult<FeedRecipeDto>> GetPersonalizedFeedAsync(Guid currentUserId, int page, int pageSize, CancellationToken cancellationToken = default);
}
