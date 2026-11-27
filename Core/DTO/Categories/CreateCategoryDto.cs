using System.ComponentModel.DataAnnotations;
namespace Core.DTO.Categories;
public sealed class CreateCategoryDto { [Required, StringLength(100)] public string Name { get; init; } = string.Empty; }
