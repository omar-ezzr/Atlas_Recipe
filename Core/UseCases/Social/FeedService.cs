using Core.Common;
using Core.DTO.Social;
using Core.Interfaces.Repositories;
using Core.Interfaces.Services;

namespace Core.UseCases.Social;

public sealed class FeedService : IFeedService
{
    private readonly IFeedRepository _repository;

    public FeedService(IFeedRepository repository)
    {
        _repository = repository;
    }

    public Task<PagedResult<FeedRecipeDto>> GetPersonalizedFeedAsync(Guid currentUserId, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        return _repository.GetPersonalizedFeedAsync(currentUserId, page, pageSize, cancellationToken);
    }
}
