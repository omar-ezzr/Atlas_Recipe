import { Component, DestroyRef, ElementRef, HostListener, OnInit, ViewChild, ChangeDetectionStrategy, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';

import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { NotificationsComponent } from '../../pages/notifications/notifications.component';

@Component({
    selector: 'app-navbar',
    imports: [RouterLink, RouterLinkActive, NotificationsComponent],
    templateUrl: './navbar.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './navbar.component.css'
})
export class NavbarComponent implements OnInit {
  isMenuOpen = false;
  unreadCount = 0;
  notificationsOpen = false;
  private inbox?: NotificationsComponent;
  private refreshWhenReady = false;
  private countRequest = 0;
  private authenticated = false;
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild('notificationWrap') notificationWrap?: ElementRef<HTMLElement>;
  @ViewChild(NotificationsComponent) set notificationComponent(value: NotificationsComponent | undefined) {
    this.inbox = value;
    if (value && this.refreshWhenReady) {
      this.refreshWhenReady = false;
      value.load();
    }
  }

  constructor(
    private router: Router,
    private auth: AuthService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.syncSession();
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event instanceof NavigationEnd) this.syncSession();
    });
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (this.notificationsOpen) {
      this.notificationsOpen = false;
      this.notificationWrap?.nativeElement.querySelector<HTMLButtonElement>('.notification-bell')?.focus();
    }
    this.closeMenu();
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (this.notificationsOpen && !this.notificationWrap?.nativeElement.contains(event.target as Node)) {
      this.notificationsOpen = false;
    }
  }

  toggleNotifications(): void {
    if (!this.auth.isLoggedIn()) return;
    this.notificationsOpen = !this.notificationsOpen;
    if (this.notificationsOpen) {
      this.closeMenu();
      this.loadUnreadCount();
      if (this.inbox) this.inbox.load();
      else this.refreshWhenReady = true;
    }
  }

  isLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }

  canManageRecipes(): boolean {
    return this.auth.canManageRecipes();
  }

  isAdmin(): boolean {
    return this.auth.isAdmin();
  }

  isOperator(): boolean {
    return this.auth.isLoggedIn() && this.auth.isOperator();
  }

  displayName(): string {
    return this.auth.getCurrentDisplayName() ?? 'Profile';
  }

  profileLink(): string[] {
    const userId = this.auth.getCurrentUserId();
    return userId ? ['/users', userId] : ['/recipes'];
  }

  toggleMenu(): void {
    this.isMenuOpen = !this.isMenuOpen;
    if (this.isMenuOpen) this.notificationsOpen = false;
  }

  closeMenu(): void {
    this.isMenuOpen = false;
  }

  logout() {
    this.auth.logout();
    this.authenticated = false;
    this.countRequest++;
    this.unreadCount = 0;
    this.notificationsOpen = false;
    this.refreshWhenReady = false;
    this.closeMenu();
    this.router.navigate(['/login']);
  }

  loadUnreadCount(): void {
    if (!this.auth.isLoggedIn()) {
      this.unreadCount = 0;
      return;
    }
    const request = ++this.countRequest;
    this.notificationService.unreadCount().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => { if (request === this.countRequest && this.auth.isLoggedIn()) this.unreadCount = result.count; },
      error: () => { /* Keep the last known count until it can be refreshed. */ }
    });
  }

  private syncSession(): void {
    const loggedIn = this.auth.isLoggedIn();
    if (loggedIn !== this.authenticated) {
      this.authenticated = loggedIn;
      this.countRequest++;
      this.notificationsOpen = false;
      this.unreadCount = 0;
      if (loggedIn) this.loadUnreadCount();
    }
    const url = this.router.parseUrl(this.router.url);
    if (url.queryParams['notifications'] === '1') {
      if (loggedIn && !this.notificationsOpen) this.toggleNotifications();
      this.router.navigate([], { queryParams: { notifications: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }
}
