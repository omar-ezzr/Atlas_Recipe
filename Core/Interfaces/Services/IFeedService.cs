using Core.Common;
using Core.DTO.Social;

namespace Core.Interfaces.Services;

public interface IFeedService
{
    Task<PagedResult<FeedRecipeDto>> GetPersonalizedFeedAsync(Guid currentUserId, int page, int pageSize, CancellationToken cancellationToken = default);
}
