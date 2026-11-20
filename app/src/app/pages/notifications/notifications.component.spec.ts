import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { SocialNotification } from '../../models/notification.model';
import { NotificationService } from '../../services/notification.service';
import { NotificationsComponent } from './notifications.component';

describe('NotificationsComponent', () => {
  let fixture: ComponentFixture<NotificationsComponent>;
  let component: NotificationsComponent;
  let service: jasmine.SpyObj<NotificationService>;
  const notification: SocialNotification = {
    id: 'n1', type: 'RecipeLike', actor: { id: 'u1', displayName: 'Cook' },
    recipeId: 'r1', recipeTitle: 'Soup', isRead: false, createdAt: '2026-01-15T12:00:00Z'
  };
  const page = { items: [notification], total: 1, page: 1, pageSize: 20, totalPages: 1 };

  beforeEach(async () => {
    service = jasmine.createSpyObj<NotificationService>('NotificationService', ['getNotifications', 'markRead', 'markAllRead', 'delete']);
    service.getNotifications.and.returnValue(of({ ...page, items: [{ ...notification }] }));
    await TestBed.configureTestingModule({
      imports: [NotificationsComponent],
      providers: [provideRouter([]), { provide: NotificationService, useValue: service }]
    }).compileComponents();
    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    component.unreadCount = 1;
  });

  it('loads a compact empty state and offers retry on failure', () => {
    service.getNotifications.and.returnValues(throwError(() => new Error()), of({ ...page, items: [], total: 0, totalPages: 0 }));
    component.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Could not load');
    (fixture.nativeElement.querySelector('.notification-error button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("You're all caught up");
  });

  it('marks an unread item once, closes, and links to the recipe or profile', () => {
    const response = new Subject<void>();
    service.markRead.and.returnValue(response);
    component.load();
    fixture.detectChanges();
    const item = component.notifications[0];
    const close = spyOn(component.close, 'emit');
    const changed = spyOn(component.changed, 'emit');
    expect((fixture.nativeElement.querySelector('.notification-row a') as HTMLAnchorElement).getAttribute('href')).toBe('/recipes/r1');
    expect(component.link({ ...item, recipeId: null })).toEqual(['/users', 'u1']);
    component.select(item);
    component.select(item);
    expect(service.markRead).toHaveBeenCalledOnceWith('n1');
    expect(close).toHaveBeenCalled();
    response.next();
    expect(component.notifications[0].isRead).toBeTrue();
    expect(changed).toHaveBeenCalled();
  });

  it('marks all as read and prevents duplicate requests', () => {
    const response = new Subject<void>();
    service.markAllRead.and.returnValue(response);
    component.load();
    component.markAllRead();
    component.markAllRead();
    expect(service.markAllRead).toHaveBeenCalledTimes(1);
    response.next();
    expect(component.notifications[0].isRead).toBeTrue();
  });

  it('keeps an item on delete failure and refreshes after success', () => {
    service.delete.and.returnValues(throwError(() => new Error()), of(void 0));
    component.load();
    component.delete(component.notifications[0]);
    expect(component.notifications.length).toBe(1);
    expect(component.error).toContain('Could not delete');
    service.getNotifications.and.returnValue(of({ ...page, items: [], total: 0, totalPages: 0 }));
    component.delete(component.notifications[0]);
    expect(component.notifications.length).toBe(0);
    expect(service.delete).toHaveBeenCalledTimes(2);
  });
});
