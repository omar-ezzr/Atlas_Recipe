import { Component, ElementRef, Injectable, ViewChild, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class AuthRequiredService {
  private dialog?: HTMLDialogElement;
  private previousFocus?: HTMLElement;
  private router = inject(Router);
  readonly returnUrl = signal('/recipes');
  readonly action = signal('');

  register(dialog: HTMLDialogElement): void { this.dialog = dialog; }
  open(action: string): void {
    if (!this.dialog || this.dialog.open) return;
    this.previousFocus = document.activeElement as HTMLElement;
    this.returnUrl.set(this.router.url);
    this.action.set(action);
    this.dialog.showModal();
  }
  close(): void { this.dialog?.close(); }
  restoreFocus(): void { this.previousFocus?.focus(); }
}

@Component({
  selector: 'app-auth-required-dialog',
  imports: [RouterLink],
  template: `<dialog #dialog aria-labelledby="auth-dialog-title" (close)="service.restoreFocus()">
    <h2 id="auth-dialog-title">Join ATLAS CUISINE</h2>
    <p>Sign in to {{ service.action() }} and join the cooking community.</p>
    <div class="actions">
      <a class="btn btn-primary-app" routerLink="/login" [queryParams]="{ returnUrl: service.returnUrl(), action: service.action() }" (click)="service.close()">Log in</a>
      <a class="btn btn-secondary-app" routerLink="/register" [queryParams]="{ returnUrl: service.returnUrl(), action: service.action() }" (click)="service.close()">Create an account</a>
      <button class="btn btn-text-app" type="button" (click)="service.close()">Continue exploring</button>
    </div>
  </dialog>`,
  styles: [`dialog { max-width: min(28rem, calc(100vw - 2rem)); border: 0; border-radius: 1rem; padding: 2rem; box-shadow: 0 1rem 4rem #0004; } dialog::backdrop { background: #0008; } .actions { display: flex; flex-wrap: wrap; gap: .5rem; }`]
})
export class AuthRequiredDialogComponent {
  readonly service = inject(AuthRequiredService);
  @ViewChild('dialog') set dialog(element: ElementRef<HTMLDialogElement>) { if (element) this.service.register(element.nativeElement); }
}
