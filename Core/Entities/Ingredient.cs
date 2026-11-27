using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Core.Common;

namespace Core.Entities
{
    public class Ingredient : BaseEntity
    {
            public string Name { get; set; } = default!;
public string Quantity { get; set; } = default!;
    public Guid RecipeId { get; set; }

}
}