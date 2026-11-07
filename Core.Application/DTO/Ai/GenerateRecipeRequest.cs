using System.ComponentModel.DataAnnotations;

namespace Core.Application.DTO.Ai;

public sealed class GenerateRecipeRequest
{
    [Required]
    public Guid? CuisineId { get; set; }
    [StringLength(200)]
    public string? Topic { get; set; }
    [StringLength(1000)]
    public string? Preferences { get; set; }
}
