using Core.DTO.Users;
using Core.Constants;
using FluentValidation;

namespace Core.Validators;

public sealed class UpdateUserRoleValidator : AbstractValidator<UpdateUserRoleDto>
{
    public UpdateUserRoleValidator()
    {
        RuleFor(dto => dto.Role)
            .NotEmpty()
            .Must(AppRoles.IsSupported)
            .WithMessage("Role must be User, Operator, or Admin.");
    }
}
