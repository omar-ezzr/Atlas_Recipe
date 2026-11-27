using Core.DTO.Ai;
using Core.Entities;

namespace Core.Interfaces.Services;

public interface IAiRecipeProvider
{
    Task<GeneratedRecipeDto> GenerateAsync(Cuisine cuisine, GenerateRecipeRequest request, CancellationToken cancellationToken);
}

public enum AiRecipeError { Configuration, Timeout, RateLimit, Provider, InvalidResponse }

public sealed class AiRecipeException(AiRecipeError error) : Exception
{
    public AiRecipeError Error { get; } = error;
}
