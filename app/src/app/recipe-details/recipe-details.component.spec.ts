import { ComponentFixture, TestBed } from '@angular/core/testing';
import { activatedRouteStub } from '../testing/route.stub';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { RecipeDetailsComponent } from './recipe-details.component';
import { RecipeService } from '../services/recipe.service';
import { ReviewService } from '../services/review.service';
import { DifficultyLevel, Recipe, RecipeMediaType } from '../models/recipe.model';
import { FavoriteService } from '../services/favorite.service';
import { LikeService } from '../services/like.service';
import { CommentService } from '../services/comment.service';
import { AuthService } from '../services/auth.service';
import { ToastrService } from '@openng/ngx-toastr';
import { CategoryService } from '../services/category.service';
import { CuisineService } from '../services/cuisine.service';

describe('RecipeDetailsComponent', () => {
  let component: RecipeDetailsComponent;
  let fixture: ComponentFixture<RecipeDetailsComponent>;
  let recipeService: jasmine.SpyObj<RecipeService>;
  let reviewService: jasmine.SpyObj<ReviewService>;
  let commentService: jasmine.SpyObj<CommentService>;
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  const recipe: Recipe = {
    id: 'recipe-1',
    title: 'Soup',
    description: 'Warm',
    preparationTimeMinutes: 20,
    categoryId: 'cat-1',
    category: 'Dinner',
    cuisineId: 'cuisine-1',
    cuisineName: 'Moroccan',
    cuisineSlug: 'moroccan',
    regionId: 'region-1',
    regionName: 'Souss-Massa',
    regionSlug: 'souss-massa',
    difficulty: DifficultyLevel.Easy,
    author: { id: 'user-1', displayName: 'User' },
    imageUrl: '/images/recipes/soup.webp',
    traditionalName: 'Harira',
    originDescription: 'A Ramadan soup.',
    servingOccasion: 'Ramadan',
    isTraditional: true,
    ingredients: [
      { name: 'Tomato', quantity: '2 cups' },
      { name: 'Lentils', quantity: '1 cup' }
    ],
    steps: [
      { stepNumber: 1, instruction: 'Simmer the base.' },
      { stepNumber: 2, instruction: 'Add lentils.' }
    ],
    likeCount: 2,
    isLikedByCurrentUser: true
  };

  beforeEach(async () => {
    recipeService = jasmine.createSpyObj<RecipeService>('RecipeService', ['getById', 'update', 'updateVideo', 'delete', 'addMedia', 'removeMedia', 'setMainMedia', 'reorderMedia']);
    reviewService = jasmine.createSpyObj<ReviewService>('ReviewService', ['getByRecipe', 'create', 'update']);
    commentService = jasmine.createSpyObj<CommentService>('CommentService', ['getByRecipe', 'create', 'update', 'delete']);
    commentService.getByRecipe.and.returnValue(of({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 }));
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['isLoggedIn', 'hasStoredSession', 'isAdmin', 'isOperator', 'getAssignedCuisineId', 'getCurrentUserId', 'canManageRecipes']);

    reviewService.getByRecipe.and.returnValue(of([]));
    recipeService.getById.and.returnValue(of({ ...recipe, ingredients: [...recipe.ingredients], steps: [...recipe.steps] }));
    recipeService.update.and.returnValue(of({ ...recipe, title: 'Updated soup' }));
    recipeService.addMedia.and.returnValue(of(photo('three', false, 2)));
    recipeService.removeMedia.and.returnValue(of(void 0));
    recipeService.setMainMedia.and.returnValue(of(void 0));
    recipeService.reorderMedia.and.returnValue(of(void 0));
    auth.isLoggedIn.and.returnValue(true);
    auth.hasStoredSession.and.returnValue(true);
    auth.isAdmin.and.returnValue(false);
    auth.isOperator.and.returnValue(false);
    auth.getAssignedCuisineId.and.returnValue(null);
    auth.canManageRecipes.and.returnValue(true);
    auth.getCurrentUserId.and.returnValue('user-1');

    await TestBed.configureTestingModule({
      imports: [RecipeDetailsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        { provide: RecipeService, useValue: recipeService },
        { provide: CategoryService, useValue: { getAll: () => of([{ id: 'cat-1', name: 'Dinner' }]) } },
        { provide: CuisineService, useValue: { getAll: () => of([{ id: 'cuisine-1', name: 'Moroccan', slug: 'moroccan', countryCode: 'MA', isActive: true }]), getRegions: () => of([{ id: 'region-1', name: 'Souss-Massa', slug: 'souss-massa', cuisineId: 'cuisine-1', cuisineName: 'Moroccan', isActive: true }]) } },
        { provide: ReviewService, useValue: reviewService },
        { provide: FavoriteService, useValue: { check: () => of({ isFavorite: false }) } },
        { provide: LikeService, useValue: { getStatus: () => of({ isLiked: true, likeCount: 2 }), like: () => of(void 0), unlike: () => of(void 0) } },
        { provide: CommentService, useValue: commentService },
        { provide: AuthService, useValue: auth },
        { provide: ToastrService, useValue: jasmine.createSpyObj<ToastrService>('ToastrService', ['success', 'error', 'warning', 'info']) }
      ]
    }).compileComponents();

  });

  function createComponent(queryEdit = false): void {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: {
        snapshot: {
          paramMap: { get: () => 'recipe-1' },
          queryParamMap: { get: (key: string) => queryEdit && key === 'edit' ? 'true' : null }
        }
      }
    });

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(RecipeDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('shows the photographer, source and license for a credited catalog image', () => {
    recipeService.getById.and.returnValue(of({ ...recipe, imageUrl: '/images/recipes/moroccan-harira.jpg' }));
    createComponent();
    const credit = fixture.nativeElement.querySelector('.recipe-photo-credit') as HTMLElement;
    expect(credit.textContent).toContain('AxlsPacific');
    expect(credit.textContent).toContain('CC BY-SA 4.0');
    expect(credit.textContent).toContain('resized');
    expect(credit.querySelectorAll('a').length).toBe(2);
  });

  it('does not display a catalog credit for an unrelated image', () => {
    createComponent();
    expect(fixture.nativeElement.querySelector('.recipe-photo-credit')).toBeNull();
  });

  it('loads a validated privacy-enhanced player only after play', () => {
    recipeService.getById.and.returnValue(of({ ...recipe, videoUrl: 'https://youtu.be/abcdefghijk' }));
    createComponent();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(fixture.nativeElement.querySelector('.video-section a').getAttribute('href')).toBe('https://youtu.be/abcdefghijk');
    fixture.nativeElement.querySelector('.video-play').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe').getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk');
  });

  it('hides the video section when the URL is missing or unsafe', () => {
    createComponent();
    expect(fixture.nativeElement.querySelector('.video-section')).toBeNull();
    component.recipe = { ...recipe, videoUrl: 'https://localhost/video' };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.video-section')).toBeNull();
  });

  it('lets only admins and operators assigned to the recipe cuisine manage its video', () => {
    auth.canManageRecipes.and.returnValue(false);
    createComponent();
    expect(fixture.nativeElement.querySelector('.video-section')).toBeNull();
    auth.isOperator.and.returnValue(true);
    auth.getAssignedCuisineId.and.returnValue(recipe.cuisineId);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#recipe-video-url')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.video-actions').textContent).toContain('Save video');
    expect(fixture.nativeElement.querySelector('.video-editor').textContent).toContain('Video management');
    expect(component.canManageRecipe()).toBeTrue();
    recipeService.updateVideo.and.returnValue(of({ ...recipe, videoUrl: 'https://vimeo.com/123456' }));
    component.videoInput = 'https://vimeo.com/123456';
    component.saveVideo();
    fixture.detectChanges();
    expect(recipeService.updateVideo).toHaveBeenCalledWith(recipe.id, 'https://vimeo.com/123456');
    expect(fixture.nativeElement.querySelector('.video-actions').textContent).toContain('Remove');
    auth.getAssignedCuisineId.and.returnValue('other-cuisine');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.video-editor')).toBeNull();
    recipeService.updateVideo.calls.reset();
    component.saveVideo(true);
    expect(recipeService.updateVideo).not.toHaveBeenCalled();
    auth.getAssignedCuisineId.and.returnValue(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.video-editor')).toBeNull();
    auth.isOperator.and.returnValue(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.video-editor')).toBeNull();
    auth.isLoggedIn.and.returnValue(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.video-editor')).toBeNull();
    fixture.nativeElement.querySelector('.video-play').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe').getAttribute('src')).toBe('https://player.vimeo.com/video/123456');
    component.recipe = { ...recipe, videoUrl: null };
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.video-section')).toBeNull();
    auth.isLoggedIn.and.returnValue(true);
    auth.isAdmin.and.returnValue(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#recipe-video-url')).not.toBeNull();
  });

  it('shows the empty editor to admins and saves, replaces and removes the video', () => {
    auth.isAdmin.and.returnValue(true);
    createComponent();
    expect(fixture.nativeElement.querySelector('.video-section').textContent).toContain('No video added yet');
    const videoUrl = 'https://www.dailymotion.com/video/x123abc';
    recipeService.updateVideo.and.returnValue(of({ ...recipe, videoUrl }));
    component.videoInput = videoUrl;
    component.saveVideo();
    fixture.detectChanges();
    expect(recipeService.updateVideo).toHaveBeenCalledWith(recipe.id, videoUrl);
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    fixture.nativeElement.querySelector('.video-play').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe').getAttribute('src')).toBe('https://www.dailymotion.com/embed/video/x123abc');
    recipeService.updateVideo.and.returnValue(of({ ...recipe, videoUrl: 'https://vimeo.com/123456' }));
    component.videoInput = 'https://vimeo.com/123456';
    component.saveVideo();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    component.playVideo();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe').getAttribute('src')).toBe('https://player.vimeo.com/video/123456');
    recipeService.updateVideo.and.returnValue(of({ ...recipe, videoUrl: null }));
    component.saveVideo(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(component.videoSuccess).toBe('Video removed.');
  });

  it('shows an external link without a player for unsupported providers', () => {
    recipeService.getById.and.returnValue(of({ ...recipe, videoUrl: 'https://video.example.org/demo' }));
    createComponent();
    expect(fixture.nativeElement.querySelector('.video-section a').textContent).toContain('Watch on original platform');
    expect(fixture.nativeElement.querySelector('iframe, .video-play')).toBeNull();
  });

  it('preserves the saved player on invalid input and failed requests', () => {
    auth.isAdmin.and.returnValue(true);
    recipeService.getById.and.returnValue(of({ ...recipe, videoUrl: 'https://youtu.be/abcdefghijk' }));
    createComponent();
    component.playVideo();
    component.videoInput = 'http://example.com/video';
    component.saveVideo();
    expect(component.videoError).toContain('HTTPS');
    expect(recipeService.updateVideo).not.toHaveBeenCalled();
    recipeService.updateVideo.and.returnValue(throwError(() => new Error('failure')));
    component.videoInput = 'https://vimeo.com/123456';
    component.saveVideo();
    fixture.detectChanges();
    expect(component.videoError).toContain('Could not save');
    expect(component.recipe?.videoUrl).toBe('https://youtu.be/abcdefghijk');
    expect(fixture.nativeElement.querySelector('iframe').getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk');
  });

  it('disables the editor while a video update is pending', () => {
    auth.isAdmin.and.returnValue(true);
    const request = new Subject<Recipe>();
    recipeService.updateVideo.and.returnValue(request);
    createComponent();
    component.videoInput = 'https://vimeo.com/123456';
    component.saveVideo();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#recipe-video-url').matches(':disabled')).toBeTrue();
    expect(fixture.nativeElement.querySelector('.video-actions button').disabled).toBeTrue();
    request.next({ ...recipe, videoUrl: component.videoInput });
    request.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#recipe-video-url').matches(':disabled')).toBeFalse();
  });

  it('credits the replacement manakish photo and its license', () => {
    recipeService.getById.and.returnValue(of({ ...recipe, imageUrl: '/images/recipes/lebanese-manakish-zaatar.jpg' }));
    createComponent();
    const credit = fixture.nativeElement.querySelector('.recipe-photo-credit') as HTMLElement;
    expect(credit.textContent).toContain('Elie.ghob');
    expect(credit.textContent).toContain('CC BY-SA 4.0');
  });

  it('shows management actions to admins and operator owners only', () => {
    auth.canManageRecipes.and.returnValue(false);
    createComponent();
    expect(component.canManageRecipe()).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Edit Recipe');
    auth.isOperator.and.returnValue(true);
    expect(component.canManageRecipe()).toBeTrue();
    auth.getCurrentUserId.and.returnValue('other-user');
    expect(component.canManageRecipe()).toBeFalse();
    auth.isOperator.and.returnValue(false);
    auth.canManageRecipes.and.returnValue(true);
    fixture.detectChanges();
    expect(component.canManageRecipe()).toBeTrue();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.actions-trigger')!.click();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Edit');
  });

  it('renders compact like and save controls with state and accessible names', () => {
    createComponent();
    const root = fixture.nativeElement as HTMLElement;
    const like = root.querySelector<HTMLButtonElement>('.like-action')!;
    const save = root.querySelector<HTMLButtonElement>('.save-action')!;
    expect(like.textContent!.trim()).toBe('♥ 2');
    expect(like.getAttribute('aria-pressed')).toBe('true');
    expect(save.textContent!.trim()).toBe('');
    expect(save.querySelector('svg')!.getAttribute('fill')).toBe('none');
    component.isLiked = false;
    component.isFavorite = true;
    fixture.detectChanges();
    expect(like.textContent!.trim()).toBe('♡ 2');
    expect(like.getAttribute('aria-label')).toBe('Like recipe');
    expect(save.getAttribute('aria-label')).toBe('Remove saved recipe');
    expect(save.getAttribute('aria-pressed')).toBe('true');
    expect(save.querySelector('svg')!.getAttribute('fill')).toBe('currentColor');
  });

  it('opens and closes the actions disclosure on toggle, Escape and outside click', () => {
    createComponent();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('.actions-trigger')!;
    const menu = root.querySelector<HTMLElement>('.actions-menu')!;
    trigger.click(); fixture.detectChanges();
    expect(menu.hidden).toBeFalse();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    trigger.click(); fixture.detectChanges();
    expect(menu.hidden).toBeTrue();
    trigger.click(); fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(menu.hidden).toBeTrue();
    expect(document.activeElement).toBe(trigger);
    trigger.click(); fixture.detectChanges();
    document.body.click(); fixture.detectChanges();
    expect(menu.hidden).toBeTrue();
  });

  it('always exposes Share and limits management actions to authorized users', () => {
    auth.hasStoredSession.and.returnValue(false);
    auth.canManageRecipes.and.returnValue(false);
    createComponent();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('.actions-trigger')!;
    trigger.click(); fixture.detectChanges();
    expect(root.querySelectorAll('.actions-menu button').length).toBe(1);
    expect(root.querySelector('.actions-menu')!.textContent).toContain('Share');
    auth.hasStoredSession.and.returnValue(true);
    fixture.detectChanges();
    expect(root.querySelectorAll('.actions-menu button').length).toBe(1);
    auth.canManageRecipes.and.returnValue(true);
    fixture.detectChanges();
    expect(root.querySelectorAll('.actions-menu button').length).toBe(3);
  });

  it('closes the disclosure and invokes each existing action', () => {
    createComponent();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('.actions-trigger')!;
    const share = spyOn(component, 'share').and.resolveTo();
    const edit = spyOn(component, 'editRecipe');
    const confirmDelete = spyOn(window, 'confirm').and.returnValue(false);
    for (let index = 0; index < 3; index++) {
      trigger.click(); fixture.detectChanges();
      root.querySelectorAll<HTMLButtonElement>('.actions-menu button')[index].click();
      fixture.detectChanges();
      expect(component.actionsOpen).toBeFalse();
    }
    expect(share).toHaveBeenCalled();
    expect(edit).toHaveBeenCalled();
    expect(confirmDelete).toHaveBeenCalledWith('Delete Soup?');
    expect(recipeService.delete).not.toHaveBeenCalled();
  });

  it('loads the recipe and reviews', () => {
    createComponent();

    expect(component.recipe?.id).toBe('recipe-1');
    expect(reviewService.getByRecipe).toHaveBeenCalledWith('recipe-1');
  });

  it('uses the recipe placeholder when an image fails to load', () => {
    const image = document.createElement('img');
    image.src = 'https://example.test/missing.jpg';
    component.onImageError({ target: image } as unknown as Event);
    expect(image.src).toContain('/assets/recipe-placeholder.webp');
  });

  it('selects the main photo first and renders image-only gallery markup', () => {
    recipeService.getById.and.returnValue(of({ ...recipe, media: [photo('two', true, 1), photo('one', false, 0)] }));
    createComponent();

    expect(component.activeMedia?.id).toBe('two');
    expect(fixture.nativeElement.querySelector('video')).toBeNull();
    expect(fixture.nativeElement.querySelector('.hero-image')?.tagName).toBe('IMG');
  });

  it('falls back to the first ordered photo when no cover is set', () => {
    recipeService.getById.and.returnValue(of({ ...recipe, media: [photo('two', false, 1), photo('one', false, 0)] }));
    createComponent();

    expect(component.activeMedia?.id).toBe('one');
  });

  it('rejects MP4 and WebM photos in edit mode', () => {
    createComponent(true);
    component.onEditMediaSelected({ target: { files: [new File([new Uint8Array([1])], 'clip.mp4', { type: 'video/mp4' })], value: 'selected' } } as unknown as Event);
    expect(component.editError).toBe('Choose a JPEG, PNG, or WebP image.');

    component.onEditMediaSelected({ target: { files: [new File([new Uint8Array([1])], 'clip.webm', { type: 'video/webm' })], value: 'selected' } } as unknown as Event);
    expect(component.editError).toBe('Choose a JPEG, PNG, or WebP image.');
    expect(recipeService.addMedia).not.toHaveBeenCalled();
  });

  it('sets cover, reorders, and prevents deleting the final photo', () => {
    const photos = [photo('one', true, 0), photo('two', false, 1)];
    recipeService.getById.and.returnValue(of({ ...recipe, media: photos }));
    createComponent(true);

    component.setMainMedia(component.orderedMedia[1]);
    component.moveMedia(component.orderedMedia[1], -1);
    component.removeMedia(component.orderedMedia[0]);

    expect(recipeService.setMainMedia).toHaveBeenCalledWith('recipe-1', 'two');
    expect(recipeService.reorderMedia).toHaveBeenCalledWith('recipe-1', ['two', 'one']);
    expect(recipeService.removeMedia).toHaveBeenCalledWith('recipe-1', 'one');

    component.recipe = { ...recipe, media: [photo('one', true, 0)] };
    component.removeMedia(component.orderedMedia[0]);
    expect(recipeService.removeMedia).toHaveBeenCalledTimes(1);
  });

  it('validates review rating', () => {
    createComponent();
    component.newReview.rating = 6;

    component.submitReview();

    expect(component.reviewError).toBe('Rating must be between 1 and 5.');
    expect(reviewService.create).not.toHaveBeenCalled();
  });

  it('offers guests a sign-in link instead of a rating submission form', () => {
    auth.hasStoredSession.and.returnValue(false);
    auth.isLoggedIn.and.returnValue(false);
    createComponent();
    const link = fixture.nativeElement.querySelector('.community-signin') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toContain('/login?returnUrl=%2Frecipes%2Frecipe-1');
    expect(fixture.nativeElement.querySelector('.review-form')).toBeNull();
  });

  it('keeps comment creation, icon editing and deletion functional', () => {
    const comment = { id: 'comment-1', recipeId: 'recipe-1', content: 'Helpful tip', createdAt: '2025-01-01', author: { id: 'user-1', displayName: 'Cook' } };
    commentService.create.and.returnValue(of(comment));
    commentService.update.and.returnValue(of({ ...comment, content: 'Updated tip' }));
    commentService.delete.and.returnValue(of(void 0));
    createComponent();
    component.newComment = 'Helpful tip';
    component.submitComment(); fixture.detectChanges();
    expect(commentService.create).toHaveBeenCalledWith('recipe-1', { content: 'Helpful tip' });
    (fixture.nativeElement.querySelector('button[title="Edit comment"]') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(component.editingCommentId).toBe('comment-1');
    component.editingCommentContent = 'Updated tip';
    component.saveComment(comment); fixture.detectChanges();
    expect(commentService.update).toHaveBeenCalledWith('comment-1', { content: 'Updated tip' });
    expect(fixture.nativeElement.querySelector('.comment-card').textContent).toContain('Updated tip');
    (fixture.nativeElement.querySelector('button[title="Delete comment"]') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(commentService.delete).toHaveBeenCalledWith('comment-1');
    expect(fixture.nativeElement.querySelector('.comment-card')).toBeNull();
  });

  it('renders five labeled native radios with the existing default and no rating dropdown', async () => {
    createComponent();
    await fixture.whenStable(); fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('.review-form') as HTMLFormElement;
    const radios = Array.from(form.querySelectorAll<HTMLInputElement>('input[type=radio][name=rating]'));
    expect(radios.length).toBe(5);
    expect(form.querySelector('select[name=rating]')).toBeNull();
    expect(radios.map(radio => radio.getAttribute('aria-label'))).toEqual(['1 out of 5 stars', '2 out of 5 stars', '3 out of 5 stars', '4 out of 5 stars', '5 out of 5 stars']);
    expect(radios[4].checked).toBeTrue();
    expect(component.newReview.rating).toBe(5);
  });

  it('selects 1, 3, and 5 using the native radios', async () => {
    createComponent();
    await fixture.whenStable(); fixture.detectChanges();
    const radios = fixture.nativeElement.querySelectorAll('input[type=radio][name=rating]') as NodeListOf<HTMLInputElement>;
    for (const value of [1, 3, 5]) {
      radios[value - 1].click(); fixture.detectChanges();
      expect(component.newReview.rating).toBe(value);
      expect(radios[value - 1].checked).toBeTrue();
      expect(fixture.nativeElement.querySelector('.rating-value').textContent).toContain(`${value} out of 5 stars`);
    }
  });

  it('previews hovered stars without changing the selected rating', async () => {
    createComponent();
    await fixture.whenStable(); fixture.detectChanges();
    const options = fixture.nativeElement.querySelectorAll('.rating-option') as NodeListOf<HTMLElement>;
    options[1].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(component.newReview.rating).toBe(5);
    expect(fixture.nativeElement.querySelectorAll('.rating-option svg.filled').length).toBe(2);
    fixture.nativeElement.querySelector('.rating-options').dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.rating-option svg.filled').length).toBe(5);
  });

  it('uses focusable native radios and submits the selected numeric rating', async () => {
    reviewService.create.and.returnValue(of(void 0));
    createComponent();
    await fixture.whenStable(); fixture.detectChanges();
    const radio = fixture.nativeElement.querySelector('input[aria-label="3 out of 5 stars"]') as HTMLInputElement;
    document.body.appendChild(fixture.nativeElement);
    radio.focus();
    expect(document.activeElement).toBe(radio);
    radio.click(); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.review-form') as HTMLFormElement).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(reviewService.create).toHaveBeenCalledWith({ recipeId: 'recipe-1', rating: 3 });
    expect(fixture.nativeElement.querySelector('.review-form textarea')).toBeNull();
    fixture.nativeElement.remove();
  });

  it('renders a read-only star rating with an accessible numeric label', () => {
    reviewService.getByRecipe.and.returnValue(of([{ id: 'review-1', recipeId: 'recipe-1', userId: 'user-1', author: { id: 'user-1', displayName: 'Cook' }, rating: 4, createdAt: '2025-01-01' }]));
    createComponent();
    const rating = fixture.nativeElement.querySelector('.review-rating') as HTMLElement;
    expect(rating.getAttribute('aria-label')).toBe('4.0 out of 5 stars');
    expect(rating.textContent?.replace(/\s/g, '')).toBe('★★★★☆');
    expect(rating.querySelector('input,button')).toBeNull();
  });

  it('updates the current user rating once and displays the actual average', () => {
    const reviews = [
      { id: 'review-1', recipeId: 'recipe-1', userId: 'user-1', author: { id: 'user-1', displayName: 'Cook' }, rating: 4, createdAt: '2025-01-01' },
      { id: 'review-2', recipeId: 'recipe-1', userId: 'user-2', author: { id: 'user-2', displayName: 'Other' }, rating: 5, createdAt: '2025-01-01' }
    ];
    reviewService.getByRecipe.and.returnValue(of(reviews));
    const response = new Subject<void>();
    reviewService.update.and.returnValue(response);
    createComponent();
    expect(component.newReview.rating).toBe(4);
    expect(fixture.nativeElement.querySelector('.rating-summary').textContent).toContain('4.5 / 5');
    expect(fixture.nativeElement.querySelector('.rating-summary').textContent).toContain('2 ratings');
    component.newReview.rating = 3;
    component.submitReview();
    component.submitReview();
    expect(reviewService.update).toHaveBeenCalledOnceWith('review-1', { rating: 3 });
    expect(reviewService.create).not.toHaveBeenCalled();
    response.next();
    expect(component.reviewSuccess).toContain('updated');
  });

  it('enters edit mode from edit query for an admin', () => {
    createComponent(true);

    expect(component.isEditMode).toBeTrue();
  });

  it('prefills existing recipe values', () => {
    createComponent(true);

    expect(component.editRecipeModel).toEqual(jasmine.objectContaining({
      title: 'Soup',
      description: 'Warm',
      imageUrl: '/images/recipes/soup.webp',
      categoryId: 'cat-1',
      cuisineId: 'cuisine-1',
      regionId: 'region-1',
      traditionalName: 'Harira',
      originDescription: 'A Ramadan soup.',
      servingOccasion: 'Ramadan',
      isTraditional: true
    }));
  });

  it('prefills existing ingredients', () => {
    createComponent(true);

    expect(component.editRecipeModel?.ingredients).toEqual([
      { name: 'Tomato', quantity: '2 cups' },
      { name: 'Lentils', quantity: '1 cup' }
    ]);
  });

  it('prefills existing steps and instructions', () => {
    createComponent(true);

    expect(component.editRecipeModel?.steps).toEqual([
      { stepNumber: 1, instruction: 'Simmer the base.' },
      { stepNumber: 2, instruction: 'Add lentils.' }
    ]);
  });

  it('adds and removes ingredients while keeping at least one', () => {
    createComponent(true);

    component.addIngredient();
    expect(component.editRecipeModel?.ingredients.length).toBe(3);

    component.removeIngredient(2);
    expect(component.editRecipeModel?.ingredients.length).toBe(2);

    component.removeIngredient(1);
    component.removeIngredient(0);
    expect(component.editRecipeModel?.ingredients.length).toBe(1);
  });

  it('adds and removes steps while keeping sequential numbers', () => {
    createComponent(true);

    component.addStep();
    expect(component.editRecipeModel?.steps.length).toBe(3);

    component.removeStep(0);

    expect(component.editRecipeModel?.steps.map(step => step.stepNumber)).toEqual([1, 2]);
  });

  it('renumbers step numbers sequentially before update', () => {
    createComponent(true);
    component.editRecipeModel!.steps = [
      { stepNumber: 4, instruction: 'First' },
      { stepNumber: 9, instruction: 'Second' }
    ];

    component.saveRecipe();

    expect(recipeService.update).toHaveBeenCalledWith(
      'recipe-1',
      jasmine.objectContaining({
        steps: [
          { stepNumber: 1, instruction: 'First' },
          { stepNumber: 2, instruction: 'Second' }
        ]
      })
    );
  });

  it('prevents API submission for an empty step instruction', () => {
    createComponent(true);
    component.editRecipeModel!.steps[0].instruction = ' ';

    component.saveRecipe();

    expect(recipeService.update).not.toHaveBeenCalled();
    expect(component.editError).toBe('Please add an instruction for every preparation step.');
  });



  it('saves blank ingredient quantity as blank', () => {
    createComponent(true);
    component.editRecipeModel!.ingredients = [{ name: 'Salt', quantity: '' }];

    component.saveRecipe();

    expect(recipeService.update).toHaveBeenCalledWith(
      'recipe-1',
      jasmine.objectContaining({
        ingredients: [{ name: 'Salt', quantity: '' }]
      })
    );
  });

  it('trims whitespace quantity to blank instead of zero', () => {
    createComponent(true);
    component.editRecipeModel!.ingredients = [{ name: 'Salt', quantity: '   ' }];

    component.saveRecipe();

    expect(recipeService.update).toHaveBeenCalledWith(
      'recipe-1',
      jasmine.objectContaining({
        ingredients: [{ name: 'Salt', quantity: '' }]
      })
    );
  });

  it('shows readable category validation before update', () => {
    createComponent(true);
    component.editRecipeModel!.categoryId = '';

    component.saveRecipe();

    expect(recipeService.update).not.toHaveBeenCalled();
    expect(component.editError).toBe('Please select a category.');
  });

  it('update payload contains the complete recipe aggregate', () => {
    createComponent(true);

    component.saveRecipe();

    expect(recipeService.update).toHaveBeenCalledWith('recipe-1', jasmine.objectContaining({
      title: 'Soup',
      description: 'Warm',
      preparationTimeMinutes: 20,
      difficulty: DifficultyLevel.Easy,
      categoryId: 'cat-1',
      cuisineId: 'cuisine-1',
      regionId: 'region-1',
      imageUrl: '/images/recipes/soup.webp',
      traditionalName: 'Harira',
      originDescription: 'A Ramadan soup.',
      isTraditional: true,
      servingOccasion: 'Ramadan',
      ingredients: [
        { name: 'Tomato', quantity: '2 cups' },
        { name: 'Lentils', quantity: '1 cup' }
      ],
      steps: [
        { stepNumber: 1, instruction: 'Simmer the base.' },
        { stepNumber: 2, instruction: 'Add lentils.' }
      ]
    }));
  });

  it('successful update returns to normal details mode', () => {
    createComponent(true);

    component.saveRecipe();

    expect(component.isEditMode).toBeFalse();
    expect(component.recipe?.title).toBe('Updated soup');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
      queryParams: { edit: null },
      replaceUrl: true
    }));
  });

  it('cancel discards edits without submitting', () => {
    createComponent(true);
    component.editRecipeModel!.title = 'Draft title';

    component.cancelEdit();

    expect(recipeService.update).not.toHaveBeenCalled();
    expect(component.isEditMode).toBeFalse();
    expect(component.recipe?.title).toBe('Soup');
  });

  it('does not enter edit mode for a non-owner', () => {
    auth.canManageRecipes.and.returnValue(false);
    auth.getCurrentUserId.and.returnValue('other-user');

    createComponent(true);

    expect(component.isEditMode).toBeFalse();
    expect(component.editRecipeModel).toBeNull();
  });

  function photo(id: string, isMain: boolean, sortOrder: number) {
    return {
      id,
      url: `/images/recipes/${id}.jpg`,
      mediaType: RecipeMediaType.Image,
      contentType: 'image/jpeg',
      isMain,
      sortOrder
    };
  }
});
