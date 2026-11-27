using Core.DTO.Users;
using FluentValidation;

namespace Core.Validators;

public sealed class UpdateUserStatusValidator : AbstractValidator<UpdateUserStatusDto>
{
    public UpdateUserStatusValidator()
    {
        RuleFor(dto => dto).NotNull();
    }
}
