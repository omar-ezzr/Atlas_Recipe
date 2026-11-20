import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterModule } from '@angular/router';
import { SocialNotification } from '../../models/notification.model';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-notifications',
  imports: [CommonModule, RouterModule],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class NotificationsComponent {
  @Input() unreadCount = 0;
  @Output() close = new EventEmitter<void>();
  @Output() changed = new EventEmitter<void>();

  notifications: SocialNotification[] = [];
  isLoading = false;
  error = '';
  pending = new Set<string>();
  markingAll = false;
  page = 0;
  totalPages = 0;
  private refreshQueued = false;
  private readonly destroyRef = inject(DestroyRef);

  constructor(private notificationService: NotificationService) {}

  load(): void {
    if (this.isLoading || this.pending.size || this.markingAll) {
      this.refreshQueued = true;
      return;
    }
    this.fetchPage(1);
  }

  loadMore(): void {
    if (!this.isLoading && !this.pending.size && !this.markingAll && this.page < this.totalPages) {
      this.fetchPage(this.page + 1);
    }
  }

  retry(): void {
    this.error = '';
    this.load();
  }

  private fetchPage(page: number): void {
    this.isLoading = true;
    this.notificationService.getNotifications(page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        if (this.error.startsWith('Could not load')) this.error = '';
        this.notifications = page === 1 ? result.items : [...this.notifications, ...result.items];
        this.page = result.page;
        this.totalPages = result.totalPages;
        this.isLoading = false;
        this.runQueuedRefresh();
      },
      error: () => {
        this.error = 'Could not load notifications. Please try again.';
        this.isLoading = false;
        this.runQueuedRefresh();
      }
    });
  }

  message(notification: SocialNotification): string {
    return notification.type === 'RecipeLike'
      ? `${notification.actor.displayName} liked ${notification.recipeTitle || 'your recipe'}`
      : `${notification.actor.displayName} commented on ${notification.recipeTitle || 'your recipe'}`;
  }

  link(notification: SocialNotification): string[] {
    return notification.recipeId ? ['/recipes', notification.recipeId] : ['/users', notification.actor.id];
  }

  select(notification: SocialNotification): void {
    if (!notification.isRead && !this.pending.has(notification.id) && !this.markingAll) {
      this.pending.add(notification.id);
      this.notificationService.markRead(notification.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          notification.isRead = true;
          this.notifications = this.notifications.map(item => item.id === notification.id ? { ...item, isRead: true } : item);
          if (this.isLoading) this.refreshQueued = true;
          this.pending.delete(notification.id);
          this.changed.emit();
          this.runQueuedRefresh();
        },
        error: () => {
          this.pending.delete(notification.id);
          this.error = 'Could not mark the notification as read. Please try again.';
          this.runQueuedRefresh();
        }
      });
    }
    this.close.emit();
  }

  markAllRead(): void {
    if (!this.unreadCount || this.isLoading || this.markingAll || this.pending.size) return;
    this.markingAll = true;
    this.error = '';
    this.notificationService.markAllRead().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.notifications = this.notifications.map(item => ({ ...item, isRead: true }));
        this.markingAll = false;
        this.changed.emit();
        this.runQueuedRefresh();
      },
      error: () => {
        this.markingAll = false;
        this.error = 'Could not mark notifications as read. Please try again.';
        this.runQueuedRefresh();
      }
    });
  }

  delete(notification: SocialNotification): void {
    if (this.pending.has(notification.id) || this.markingAll || this.isLoading) return;
    this.pending.add(notification.id);
    this.error = '';
    this.notificationService.delete(notification.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.pending.delete(notification.id);
        this.notifications = this.notifications.filter(item => item.id !== notification.id);
        this.changed.emit();
        this.load();
      },
      error: () => {
        this.pending.delete(notification.id);
        this.error = 'Could not delete the notification. Please try again.';
        this.runQueuedRefresh();
      }
    });
  }

  private runQueuedRefresh(): void {
    if (this.refreshQueued && !this.isLoading && !this.pending.size && !this.markingAll) {
      this.refreshQueued = false;
      this.load();
    }
  }
}
