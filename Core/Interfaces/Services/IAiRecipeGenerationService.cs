using Core.Common;
using Core.DTO.Ai;

namespace Core.Interfaces.Services;

public interface IAiRecipeGenerationService
{
    Task<ServiceResult<GeneratedRecipeDto>> GenerateAsync(GenerateRecipeRequest request, CancellationToken cancellationToken);
}
