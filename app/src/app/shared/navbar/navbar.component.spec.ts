import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NavbarComponent } from './navbar.component';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { of } from 'rxjs';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;
  let auth: jasmine.SpyObj<AuthService>;
  let notifications: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['isLoggedIn', 'logout', 'isAdmin', 'isOperator', 'canManageRecipes', 'getCurrentDisplayName', 'getCurrentUserId']);
    notifications = jasmine.createSpyObj<NotificationService>('NotificationService', ['unreadCount', 'getNotifications', 'markRead', 'markAllRead', 'delete']);
    notifications.unreadCount.and.returnValue(of({ count: 2 }));
    notifications.getNotifications.and.returnValue(of({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 }));
    auth.getCurrentDisplayName.and.returnValue('Test Cook');
    auth.getCurrentUserId.and.returnValue('user-1');

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: notifications }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
  });

  it('reports login state from AuthService', () => {
    auth.isLoggedIn.and.returnValue(true);

    expect(component.isLoggedIn()).toBeTrue();
  });

  it('removes only auth tokens through AuthService on logout', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');

    component.logout();

    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('shows account-management navigation only for admins', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Admin');

    auth.isAdmin.and.returnValue(false);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Admin');
  });

  it('hides recipe management links for non-admin users', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(false);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Feed');
    expect(text).not.toContain('Create');
    expect(text).toContain('Saved');
    expect(text).not.toContain('My Recipes');
    expect((fixture.nativeElement as HTMLElement).querySelector('.notification-bell')).not.toBeNull();
    expect(text).toContain('My Profile');
    expect(text).not.toContain('Your Kitchen');
    expect(text).not.toContain('Stories from every kitchen');
    expect(text).toContain('2');
  });

  it('gives admins access to management through the admin navigation', () => {
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(true);
    auth.canManageRecipes.and.returnValue(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[routerLink="/admin/accounts"]')).not.toBeNull();
  });

  it('opens the mobile menu and closes it when a link is selected', () => {
    auth.isLoggedIn.and.returnValue(true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.menu-button')!;

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('.nav-panel')!.classList.contains('is-open')).toBeTrue();

    element.querySelector<HTMLAnchorElement>('a[routerLink="/feed"]')!.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows login and register controls to guests', () => {
    auth.isLoggedIn.and.returnValue(false);
    auth.isAdmin.and.returnValue(false);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('a[routerLink="/login"]')).not.toBeNull();
    expect(element.querySelector('a[routerLink="/register"]')).not.toBeNull();
    expect(element.querySelector('a[routerLink="/feed"]')).toBeNull();
    expect(element.querySelector('.notification-bell')).toBeNull();
  });

  it('opens, refreshes and dismisses the notification inbox without navigation', () => {
    auth.isLoggedIn.and.returnValue(true);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const bell = element.querySelector<HTMLButtonElement>('.notification-bell')!;
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate');
    bell.click();
    fixture.detectChanges();
    expect(bell.getAttribute('aria-expanded')).toBe('true');
    expect(element.textContent).toContain("You're all caught up");
    expect(notifications.getNotifications).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    component.closeOnEscape();
    fixture.detectChanges();
    expect(bell.getAttribute('aria-expanded')).toBe('false');
    bell.click();
    fixture.detectChanges();
    expect(notifications.getNotifications).toHaveBeenCalledTimes(2);
    component.closeOnOutsideClick(new MouseEvent('click'));
    fixture.detectChanges();
    expect(bell.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes and clears notification state on logout', () => {
    auth.isLoggedIn.and.returnValue(true);
    fixture.detectChanges();
    component.toggleNotifications();
    spyOn(TestBed.inject(Router), 'navigate');
    component.logout();
    expect(component.notificationsOpen).toBeFalse();
    expect(component.unreadCount).toBe(0);
  });

  it('links search to the existing recipe search interface', () => {
    fixture.detectChanges();
    const search = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.search-button')!;

    expect(search.getAttribute('href')).toBe('/recipes#recipeSearch');
    expect(search.getAttribute('aria-label')).toBe('Search recipes');
  });
});
