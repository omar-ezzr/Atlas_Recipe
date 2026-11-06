using Core.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Persistence.Configurations;

public sealed class UserCuisineFollowConfiguration : IEntityTypeConfiguration<UserCuisineFollow>
{
    public void Configure(EntityTypeBuilder<UserCuisineFollow> builder)
    {
        builder.ToTable("UserCuisineFollows");
        builder.HasKey(follow => new { follow.UserId, follow.CuisineId });
        builder.Property(follow => follow.CreatedAt).IsRequired();
        builder.HasIndex(follow => follow.CuisineId);
        builder.HasOne(follow => follow.User).WithMany().HasForeignKey(follow => follow.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(follow => follow.Cuisine).WithMany().HasForeignKey(follow => follow.CuisineId).OnDelete(DeleteBehavior.Cascade);
    }
}
