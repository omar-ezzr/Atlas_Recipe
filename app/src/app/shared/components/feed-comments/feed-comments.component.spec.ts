import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { RecipeComment } from '../../../models/recipe-comment.model';
import { AuthService } from '../../../services/auth.service';
import { CommentService } from '../../../services/comment.service';
import { AuthRequiredService } from '../auth-required-dialog/auth-required-dialog.component';
import { FeedCommentsComponent } from './feed-comments.component';

describe('FeedCommentsComponent', () => {
  let fixture: ComponentFixture<FeedCommentsComponent>;
  let service: jasmine.SpyObj<CommentService>;
  let auth: jasmine.SpyObj<AuthService>;
  let dialog: jasmine.SpyObj<AuthRequiredService>;
  const comment = (id: string): RecipeComment => ({ id, recipeId: 'r1', content: `Comment ${id}`, createdAt: '2025-01-01T00:00:00Z', author: { id: 'u1', displayName: 'Sara' } });
  const page = (items: RecipeComment[], number = 1, totalPages = 1) => ({ items, page: number, totalPages, total: items.length, pageSize: 10 });

  beforeEach(async () => {
    service = jasmine.createSpyObj('CommentService', ['getByRecipe', 'create']);
    service.getByRecipe.and.returnValue(of(page([comment('1')])));
    auth = jasmine.createSpyObj('AuthService', ['hasStoredSession']);
    auth.hasStoredSession.and.returnValue(true);
    dialog = jasmine.createSpyObj('AuthRequiredService', ['open']);
    await TestBed.configureTestingModule({ imports: [FeedCommentsComponent], providers: [provideRouter([]), { provide: CommentService, useValue: service }, { provide: AuthService, useValue: auth }, { provide: AuthRequiredService, useValue: dialog }] }).compileComponents();
    fixture = TestBed.createComponent(FeedCommentsComponent);
    fixture.componentInstance.recipeId = 'r1';
  });

  it('loads and renders comments with their authors', () => {
    fixture.detectChanges();
    expect(service.getByRecipe).toHaveBeenCalledOnceWith('r1', 1, 10);
    expect(fixture.nativeElement.textContent).toContain('Sara');
    expect(fixture.nativeElement.textContent).toContain('Comment 1');
  });

  it('shows an empty state and retries an initial error', () => {
    service.getByRecipe.and.returnValues(throwError(() => new Error()), of(page([])));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain("Couldn't load comments");
    (fixture.nativeElement.querySelector('.text-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(service.getByRecipe).toHaveBeenCalledWith('r1', 1, 10);
    expect(fixture.nativeElement.textContent).toContain('No comments yet');
  });

  it('trims, posts once while pending, clears on success and emits creation', () => {
    fixture.detectChanges();
    const pending = new Subject<RecipeComment>();
    service.create.and.returnValue(pending);
    const component = fixture.componentInstance;
    const created = spyOn(component.commentCreated, 'emit');
    component.content = '  hello  ';
    component.submit(); component.submit();
    expect(service.create).toHaveBeenCalledOnceWith('r1', { content: 'hello' });
    pending.next(comment('new')); pending.complete();
    expect(component.comments[0].id).toBe('new');
    expect(component.content).toBe('');
    expect(created).toHaveBeenCalledTimes(1);
  });

  it('rejects empty text and prompts guests without sending a request', () => {
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.content = '  '; component.submit();
    auth.hasStoredSession.and.returnValue(false);
    component.content = 'Hello'; component.submit();
    expect(dialog.open).toHaveBeenCalledWith('comment on recipes');
    expect(service.create).not.toHaveBeenCalled();
    expect(component.content).toBe('Hello');
  });

  it('retains text after a failed post', () => {
    fixture.detectChanges();
    service.create.and.returnValue(throwError(() => new Error()));
    fixture.componentInstance.content = 'Keep this';
    fixture.componentInstance.submit(); fixture.detectChanges();
    expect(fixture.componentInstance.content).toBe('Keep this');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain("Couldn't post");
  });

  it('appends unique comments and retries the same page after a failure', () => {
    service.getByRecipe.and.returnValues(of(page([comment('1')], 1, 2)), throwError(() => new Error()), of(page([comment('1'), comment('2')], 2, 2)));
    fixture.detectChanges();
    fixture.componentInstance.loadNextPage(); fixture.detectChanges();
    expect(fixture.componentInstance.page).toBe(1);
    expect(fixture.componentInstance.comments.length).toBe(1);
    fixture.componentInstance.loadNextPage(); fixture.detectChanges();
    expect(service.getByRecipe.calls.allArgs()).toEqual([['r1', 1, 10], ['r1', 2, 10], ['r1', 2, 10]]);
    expect(fixture.componentInstance.comments.map(item => item.id)).toEqual(['1', '2']);
    fixture.componentInstance.loadNextPage();
    expect(service.getByRecipe).toHaveBeenCalledTimes(3);
  });

  it('cancels pending requests when destroyed', () => {
    const pending = new Subject<any>();
    service.getByRecipe.and.returnValue(pending);
    fixture.detectChanges(); fixture.destroy();
    expect(pending.observed).toBeFalse();
  });
});
