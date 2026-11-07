import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
    selector: 'app-register',
    imports: [FormsModule, RouterLink],
    templateUrl: './register.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './register.component.css'
})
export class RegisterComponent {

  email = '';
  displayName = '';
  password = '';
  message = '';
  error = '';

  constructor(private auth: AuthService, private router: Router, private route: ActivatedRoute) {}

  register() {
    this.auth.register({
      displayName: this.displayName,
      email: this.email,
      password: this.password
    }).subscribe({
      next: () => {
        this.message = 'Account created and waiting for administrator approval.';
        setTimeout(() => this.router.navigate(['/login'], { queryParams: { returnUrl: this.route.snapshot.queryParamMap.get('returnUrl'), action: this.route.snapshot.queryParamMap.get('action') } }), 1500);
      },
error: (err) => {
  this.error =
    err.error?.message ||
    err.error?.error ||
    'Registration failed';

}
    });
  }
}
