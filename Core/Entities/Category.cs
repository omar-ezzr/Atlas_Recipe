using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Core.Common;

namespace Core.Entities
{
    public class Category : BaseEntity
    {
           public string Name { get; set; } = default!;
    public string? Description { get; set; }

    public ICollection<Recipie> Recipes { get; set; } = [];
    }
}