import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { activatedRouteStub } from '../../testing/route.stub';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { FeedComponent } from './feed.component';
import { FavoriteService } from '../../services/favorite.service';
import { FeedService } from '../../services/feed.service';
import { CuisineService } from '../../services/cuisine.service';
import { LikeService } from '../../services/like.service';
import { ToastrService } from '@openng/ngx-toastr';
import { DifficultyLevel } from '../../models/recipe.model';
import { AuthService } from '../../services/auth.service';
import { AuthRequiredService } from '../../shared/components/auth-required-dialog/auth-required-dialog.component';

describe('FeedComponent', () => {
  let fixture: ComponentFixture<FeedComponent>;
  let likeService: jasmine.SpyObj<LikeService>;
  let cuisines: jasmine.SpyObj<CuisineService>;
  const followed = { id: 'moroccan', name: 'Moroccan', slug: 'moroccan', countryCode: 'MA', isActive: true };
  const italian = { id: 'italian', name: 'Italian', slug: 'italian', countryCode: 'IT', isActive: true };
  const inactive = { id: 'inactive', name: 'Inactive', slug: 'inactive', countryCode: 'XX', isActive: false };

  const feedRecipe = {
    id: 'recipe-1',
    title: 'Soup',
    description: 'Warm',
    imageUrl: null,
    preparationTimeMinutes: 20,
    difficulty: DifficultyLevel.Easy,
    createdAt: '',
    author: { id: 'user-2', displayName: 'Cook' },
    cuisine: { id: 'cuisine-1', name: 'Moroccan' },
    category: { id: 'cat-1', name: 'Soups' },
    isFollowingCuisine: true,
    region: null,
    isTraditional: true,
    likeCount: 1,
    commentCount: 0,
    isLikedByCurrentUser: false,
    isFavoriteByCurrentUser: false
  };

  beforeEach(async () => {
    cuisines = jasmine.createSpyObj<CuisineService>('CuisineService', ['getAll', 'getFollowing']);
    cuisines.getFollowing.and.returnValue(of([followed]));
    cuisines.getAll.and.returnValue(of([followed, italian, italian, inactive]));
    likeService = jasmine.createSpyObj<LikeService>('LikeService', ['like', 'unlike']);
    likeService.like.and.returnValue(of(void 0));
    likeService.unlike.and.returnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [FeedComponent],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRouteStub },
        provideRouter([]),
        { provide: FeedService, useValue: { getFeed: () => of({ items: [feedRecipe], total: 1, page: 1, pageSize: 10, totalPages: 1 }) } },
        { provide: LikeService, useValue: likeService },
        { provide: CuisineService, useValue: cuisines },
        { provide: FavoriteService, useValue: { add: () => of(void 0), remove: () => of(void 0) } },
        { provide: AuthService, useValue: { hasStoredSession: () => true } },
        { provide: AuthRequiredService, useValue: { open: jasmine.createSpy('open') } },
        { provide: ToastrService, useValue: { error: jasmine.createSpy('error') } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FeedComponent);
  });

  it('loads the sidebars once and lists only distinct, active, unfollowed cuisines', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const following = element.querySelector('.following-sidebar')!;
    const discovery = element.querySelector('.discovery-sidebar')!;
    expect(cuisines.getFollowing).toHaveBeenCalledTimes(1);
    expect(cuisines.getAll).toHaveBeenCalledTimes(1);
    expect(following.textContent).toContain('Moroccan');
    expect(following.querySelector('a[aria-label="Explore Moroccan recipes"]')?.getAttribute('href')).toContain('cuisineId=moroccan');
    expect(discovery.textContent).toContain('Italian');
    expect(discovery.textContent).not.toContain('Moroccan');
    expect(discovery.textContent).not.toContain('Inactive');
    expect(discovery.querySelectorAll('.cuisine-link').length).toBe(1);
    expect(discovery.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(element.querySelector('app-feed-post')).not.toBeNull();
  });

  it('handles empty following and no remaining discovery cuisines', () => {
    cuisines.getFollowing.and.returnValue(of([]));
    cuisines.getAll.and.returnValue(of([]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("You aren't following any cuisines yet.");
    expect(fixture.nativeElement.textContent).toContain('No more cuisines to discover right now.');
    expect(fixture.nativeElement.querySelector('.following-sidebar .sidebar-explore')).not.toBeNull();
  });

  it('does not suggest followed cuisines when following fails and allows retry', () => {
    cuisines.getFollowing.and.returnValue(throwError(() => new Error('offline')));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.following-sidebar [role=alert]')).not.toBeNull();
    expect(element.querySelector('.discovery-sidebar .cuisine-link')).toBeNull();
    cuisines.getFollowing.and.returnValue(of([followed]));
    (element.querySelector('.following-sidebar button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.discovery-sidebar')?.textContent).toContain('Italian');
  });

  it('falls back to a placeholder if a sidebar image fails', () => {
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.cuisine-link img') as HTMLImageElement;
    image.src = '/missing.jpg';
    image.dispatchEvent(new Event('error'));
    expect(image.src).toContain('/assets/recipe-placeholder.webp');
  });

  it('maps category and labels followed and discovery recipes', () => {
    const discovery = { ...feedRecipe, id: 'recipe-2', isFollowingCuisine: false, category: { id: 'cat-2', name: 'Pastries' } };
    spyOn(TestBed.inject(FeedService), 'getFeed').and.returnValue(of({ items: [feedRecipe, discovery], total: 2, page: 1, pageSize: 10, totalPages: 1 }));
    fixture.detectChanges();
    expect(fixture.componentInstance.recipes[0].category).toBe('Soups');
    expect(fixture.componentInstance.recipes[1].categoryId).toBe('cat-2');
    const labels = fixture.nativeElement.querySelectorAll('.feed-reason') as NodeListOf<HTMLElement>;
    expect(labels[0].textContent).toContain('Following cuisine');
    expect(labels[1].textContent).toContain('Recommended for you');
    expect(fixture.nativeElement.textContent).toContain('For you');
  });

  it('loads a following feed with like state', () => {
    fixture.detectChanges();
    expect(fixture.componentInstance.recipes[0].likeCount).toBe(1);
    expect(fixture.componentInstance.recipes[0].isLikedByCurrentUser).toBeFalse();
  });

  it('shows vertical loading placeholders while the first request is pending', () => {
    spyOn(TestBed.inject(FeedService), 'getFeed').and.returnValue(new Subject<any>());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.post-skeleton').length).toBe(2);
    expect(fixture.nativeElement.querySelector('[role=status]').getAttribute('aria-label')).toBe('Loading feed');
  });

  it('exposes a load more fallback and disconnects its observer on destroy', () => {
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.totalPages = 2;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Load more');
    const observer = jasmine.createSpyObj<IntersectionObserver>('observer', ['disconnect', 'observe', 'unobserve']);
    (component as any).observer = observer;
    fixture.destroy();
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('renders an empty cuisine feed with a discovery link', () => {
    spyOn(TestBed.inject(FeedService), 'getFeed').and.returnValue(of({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 }));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Explore cuisines');
    expect(element.querySelector('a[href="/recipes"]')).not.toBeNull();
  });

  it('shows a retry state instead of an empty feed when loading fails', () => {
    spyOn(TestBed.inject(FeedService), 'getFeed').and.returnValue(throwError(() => new Error('offline')));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("couldn't load your feed");
    expect(fixture.nativeElement.textContent).not.toContain('Your feed is empty');
    expect(fixture.nativeElement.querySelector('[role=alert] button')).not.toBeNull();
  });

  it('keeps saving and appends the next page', () => {
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.toggleFavorite(component.recipes[0]);
    expect(component.recipes[0].isFavoriteByCurrentUser).toBeTrue();
    const getFeed = spyOn(TestBed.inject(FeedService), 'getFeed').and.returnValue(of({ items: [feedRecipe], total: 2, page: 2, pageSize: 1, totalPages: 2 }));
    component.totalPages = 2;
    component.loadMore();
    expect(getFeed).toHaveBeenCalledWith(2, 10);
    expect(component.currentPage).toBe(2);
    expect(component.recipes[0].cuisineName).toBe('Moroccan');
    expect(component.recipes.length).toBe(2);
    component.loadMore();
    expect(getFeed).toHaveBeenCalledTimes(1);
  });

  it('prevents duplicate page requests and retries a later-page failure without losing posts', () => {
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.totalPages = 2;
    const pending = new Subject<any>();
    const getFeed = spyOn(TestBed.inject(FeedService), 'getFeed').and.returnValue(pending);
    component.loadMore();
    component.loadMore();
    expect(getFeed).toHaveBeenCalledTimes(1);
    pending.error(new Error('offline'));
    expect(component.loadMoreError).toBeTrue();
    expect(component.recipes.length).toBe(1);
    component.loadMore();
    expect(getFeed).toHaveBeenCalledTimes(1);
    getFeed.and.returnValue(of({ items: [], total: 1, page: 2, pageSize: 10, totalPages: 2 }));
    component.retryMore();
    expect(component.currentPage).toBe(2);
    expect(component.loadMoreError).toBeFalse();
  });

  it('offers authentication to guests before social actions', () => {
    fixture.detectChanges();
    spyOn(TestBed.inject(AuthService), 'hasStoredSession').and.returnValue(false);
    const recipe = fixture.componentInstance.recipes[0];
    fixture.componentInstance.toggleLike(recipe);
    fixture.componentInstance.toggleFavorite(recipe);
    expect(TestBed.inject(AuthRequiredService).open).toHaveBeenCalledWith('like recipes');
    expect(TestBed.inject(AuthRequiredService).open).toHaveBeenCalledWith('save recipes');
    expect(likeService.like).not.toHaveBeenCalled();
  });

  it('does not send repeated save requests while one is pending', () => {
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const add = spyOn(TestBed.inject(FavoriteService), 'add').and.returnValue(new Subject<void>());
    component.toggleFavorite(component.recipes[0]);
    component.toggleFavorite(component.recipes[0]);
    expect(add).toHaveBeenCalledTimes(1);
    expect(component.busyFavorites.has('recipe-1')).toBeTrue();
  });

  it('increments count when liking an unliked recipe', () => {
    fixture.detectChanges();
    const recipe = fixture.componentInstance.recipes[0];

    fixture.componentInstance.toggleLike(recipe);

    expect(likeService.like).toHaveBeenCalledWith('recipe-1');
    expect(recipe.isLikedByCurrentUser).toBeTrue();
    expect(recipe.likeCount).toBe(2);
  });

  it('decrements count without going negative when unliking', () => {
    fixture.detectChanges();
    const recipe = fixture.componentInstance.recipes[0];
    recipe.isLikedByCurrentUser = true;
    recipe.likeCount = 0;

    fixture.componentInstance.toggleLike(recipe);

    expect(likeService.unlike).toHaveBeenCalledWith('recipe-1');
    expect(recipe.isLikedByCurrentUser).toBeFalse();
    expect(recipe.likeCount).toBe(0);
  });

  it('restores previous state when like request fails', () => {
    likeService.like.and.returnValue(throwError(() => new Error('fail')));
    fixture.detectChanges();
    const recipe = fixture.componentInstance.recipes[0];

    fixture.componentInstance.toggleLike(recipe);

    expect(recipe.isLikedByCurrentUser).toBeFalse();
    expect(recipe.likeCount).toBe(1);
  });

  it('ignores repeated clicks while a like request is in flight', () => {
    fixture.detectChanges();
    const recipe = fixture.componentInstance.recipes[0];
    fixture.componentInstance.busyLikes.add(recipe.id);

    fixture.componentInstance.toggleLike(recipe);

    expect(likeService.like).not.toHaveBeenCalled();
  });
});
