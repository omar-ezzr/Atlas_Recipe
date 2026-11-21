import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AdminNavComponent } from './admin-nav.component';

describe('AdminNavComponent', () => {
  let isAdmin: boolean;
  beforeEach(() => {
    isAdmin = false;
    TestBed.configureTestingModule({ imports: [AdminNavComponent], providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin: () => isAdmin } }] });
  });
  it('shows only the content workspace to an operator', () => {
    const fixture = TestBed.createComponent(AdminNavComponent);
    fixture.detectChanges();
    const labels = Array.from(fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>).map(a => a.textContent?.trim());
    expect(labels).toEqual(['AI generation', 'Comments', 'Ratings']);
  });
  it('keeps all admin links visible', () => {
    isAdmin = true;
    const fixture = TestBed.createComponent(AdminNavComponent);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    for (const label of ['Accounts', 'AI generation', 'Publishing', 'Recipe management', 'Create recipe', 'My recipes', 'Comments', 'Ratings', 'Categories', 'Cuisines', 'Regions']) expect(text).toContain(label);
  });
});
