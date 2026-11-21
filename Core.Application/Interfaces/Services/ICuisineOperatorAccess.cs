namespace Core.Application.Interfaces.Services;

public interface ICuisineOperatorAccess
{
    Task<Guid?> GetCuisineIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<bool> CanModerateCommentAsync(Guid userId, Guid commentId, CancellationToken cancellationToken = default);
    Task<bool> CanModerateRatingAsync(Guid userId, Guid ratingId, CancellationToken cancellationToken = default);
}
