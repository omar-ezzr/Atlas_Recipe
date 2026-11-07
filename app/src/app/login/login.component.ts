import { Component, ChangeDetectionStrategy } from '@angular/core';

import { ActivatedRoute, Router } from '@angular/router';
import { RouterLink } from '@angular/router';

import { FormsModule } from '@angular/forms';



import { ToastrService } from '@openng/ngx-toastr';

import { safeReturnUrl } from '../core/utils/return-url.util';
import { AuthService } from '../services/auth.service';


@Component({
    selector: 'app-login',
    imports: [FormsModule, RouterLink],
    templateUrl: './login.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './login.component.css'
})

export class LoginComponent {

  email = '';

  password = '';

  error = '';

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private toastr: ToastrService
  ) {}


  login() {

    this.auth.login({

      email: this.email,

      password: this.password

    }).subscribe({

      next: (res: any) => {

        this.auth.saveTokens(
          res.accessToken,
          res.refreshToken
        );

        this.toastr.success(
          'Login successful'
        );

        const action = this.route.snapshot.queryParamMap.get('action');
        if (action && ['like recipes', 'save recipes', 'follow cuisines', 'rate recipes', 'comment on recipes'].includes(action)) {
          this.toastr.info(`You can now ${action}.`);
        }
        this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
      },

      error: () => {

        this.toastr.error(
          'Invalid email or password'
        );
      }
    });
  }
}
