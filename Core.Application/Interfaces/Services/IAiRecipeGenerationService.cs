using Core.Application.Common;
using Core.Application.DTO.Ai;

namespace Core.Application.Interfaces.Services;

public interface IAiRecipeGenerationService
{
    Task<ServiceResult<GeneratedRecipeDto>> GenerateAsync(GenerateRecipeRequest request, CancellationToken cancellationToken);
}
