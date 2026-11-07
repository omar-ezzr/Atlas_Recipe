import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthRequiredDialogComponent, AuthRequiredService } from './auth-required-dialog.component';

describe('AuthRequiredDialogComponent', () => {
  it('renders the latest action and preserves the originating URL', async () => {
    await TestBed.configureTestingModule({ imports: [AuthRequiredDialogComponent], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(AuthRequiredDialogComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    spyOnProperty(router, 'url', 'get').and.returnValue('/recipes/123?tab=reviews');
    const service = TestBed.inject(AuthRequiredService);
    service.open('save recipes');
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    expect(dialog.textContent).toContain('Sign in to save recipes');
    const link = dialog.querySelector('a')!;
    expect(link.getAttribute('href')).toContain('returnUrl=%2Frecipes%2F123%3Ftab%3Dreviews');
    service.close();
    expect(dialog.open).toBeFalse();
  });
});
