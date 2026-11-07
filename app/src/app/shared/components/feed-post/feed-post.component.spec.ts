import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ToastrService } from '@openng/ngx-toastr';
import { DifficultyLevel, Recipe } from '../../../models/recipe.model';
import { CommentService } from '../../../services/comment.service';
import { AuthService } from '../../../services/auth.service';
import { AuthRequiredService } from '../auth-required-dialog/auth-required-dialog.component';
import { FeedPostComponent } from './feed-post.component';

describe('FeedPostComponent', () => {
  let fixture: ComponentFixture<FeedPostComponent>;
  const recipe: Recipe = {
    id: 'one', title: 'Soup', description: 'Warm soup', preparationTimeMinutes: 20,
    categoryId: '', category: '', cuisineId: 'c', cuisineName: 'Moroccan', cuisineSlug: 'moroccan',
    difficulty: DifficultyLevel.Easy, author: { id: 'cook', displayName: 'Cook' },
    imageUrl: '/soup.jpg', isTraditional: false, ingredients: [], steps: [], likeCount: 3
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FeedPostComponent], providers: [provideRouter([]), { provide: ToastrService, useValue: { success: jasmine.createSpy(), error: jasmine.createSpy() } }, { provide: CommentService, useValue: { getByRecipe: jasmine.createSpy().and.returnValue(of({ items: [], page: 1, totalPages: 0, total: 0, pageSize: 10 })), create: jasmine.createSpy().and.returnValue(of({ id: 'c1', recipeId: 'one', content: 'Hello', createdAt: '', author: { id: 'u1', displayName: 'Cook' } })) } }, { provide: AuthService, useValue: { hasStoredSession: () => true } }, { provide: AuthRequiredService, useValue: { open: jasmine.createSpy() } }] }).compileComponents();
    fixture = TestBed.createComponent(FeedPostComponent);
    fixture.componentInstance.recipe = recipe;
    fixture.detectChanges();
  });

  it('renders publisher, cuisine, title and image', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Cook');
    expect(el.textContent).toContain('Moroccan cuisine');
    expect(el.textContent).toContain('Soup');
    expect(el.querySelector('.post-image img')?.getAttribute('src')).toContain('/soup.jpg');
    expect(el.querySelector('a.recipe-link')?.getAttribute('href')).toBe('/recipes/one');
  });

  it('opens and closes comments inline without navigation or eager requests', () => {
    const service = TestBed.inject(CommentService);
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const button = fixture.nativeElement.querySelector('button[aria-label="Comments for Soup"]') as HTMLButtonElement;
    expect(service.getByRecipe).not.toHaveBeenCalled();
    button.click(); fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(service.getByRecipe).toHaveBeenCalledOnceWith('one', 1, 10);
    expect(fixture.nativeElement.textContent).toContain('No comments yet');
    button.click(); fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect((fixture.nativeElement.querySelector('#comments-one') as HTMLElement).hidden).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('updates the post comment count after creation', async () => {
    fixture.componentInstance.recipe = { ...recipe, commentCount: 2 };
    (fixture.nativeElement.querySelector('button[aria-label="Comments for Soup"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Hello'; textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('3 comments');
  });

  it('keeps comment expansion independent between posts', () => {
    const second = TestBed.createComponent(FeedPostComponent);
    second.componentInstance.recipe = { ...recipe, id: 'two', title: 'Stew' };
    second.detectChanges();
    (fixture.nativeElement.querySelector('button[aria-label="Comments for Soup"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(second.componentInstance.commentsOpen).toBeFalse();
    (second.nativeElement.querySelector('button[aria-label="Comments for Stew"]') as HTMLButtonElement).click();
    second.detectChanges();
    expect(fixture.componentInstance.commentsOpen).toBeTrue();
    expect(second.componentInstance.commentsOpen).toBeTrue();
    expect(TestBed.inject(CommentService).getByRecipe).toHaveBeenCalledWith('two', 1, 10);
    second.destroy();
  });

  it('emits like and save actions', () => {
    const like = spyOn(fixture.componentInstance.likeToggled, 'emit');
    const save = spyOn(fixture.componentInstance.favoriteToggled, 'emit');
    (fixture.nativeElement.querySelector('button[aria-label="Like Soup"]') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('button[aria-label="Save Soup"]') as HTMLButtonElement).click();
    expect(like).toHaveBeenCalledWith(recipe);
    expect(save).toHaveBeenCalledWith(recipe);
  });

  it('invokes sharing from its accessible button', () => {
    const share = spyOn(fixture.componentInstance, 'share').and.resolveTo();
    (fixture.nativeElement.querySelector('button[aria-label="Share Soup"]') as HTMLButtonElement).click();
    expect(share).toHaveBeenCalled();
  });
});
