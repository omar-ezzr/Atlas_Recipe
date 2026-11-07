
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { AuthRequiredDialogComponent } from './shared/components/auth-required-dialog/auth-required-dialog.component';
import { NavbarComponent } from './shared/navbar/navbar.component';

@Component({
    selector: 'app-root',
    imports: [RouterLink, RouterOutlet, NavbarComponent, AuthRequiredDialogComponent],
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './app.component.css'
})
export class AppComponent {
  readonly currentYear = new Date().getFullYear();

  constructor(public auth: AuthService) {}
}
