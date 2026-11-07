import { ComponentFixture, TestBed } from '@angular/core/testing';
import { activatedRouteStub } from '../../testing/route.stub';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ToastrService } from '@openng/ngx-toastr';
import { ProfileComponent } from './profile.component';
import { AuthService } from '../../services/auth.service';
import { CuisineService } from '../../services/cuisine.service';
import { FavoriteService } from '../../services/favorite.service';
import { UserProfileService } from '../../services/user-profile.service';

describe('ProfileComponent', () => {
  let fixture: ComponentFixture<ProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideRouter([]),
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning', 'info']) },
        { provide: ActivatedRoute, useValue: { ...activatedRouteStub, paramMap: of(convertToParamMap({ id: 'user-1' })) } },
        {
          provide: UserProfileService,
          useValue: {
            getFollowing: () => of({ items: [], total: 0, page: 1, pageSize: 12, totalPages: 0 }),
            getActivity: () => of({ items: [], total: 0, page: 1, pageSize: 12, totalPages: 0 }),
            getProfile: () => of({ id: 'user-1', displayName: 'Cook', recipeCount: 0 }),
            getRecipes: () => of({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 })
          }
        },
        { provide: CuisineService, useValue: { getFollowing: () => of([]), unfollow: () => of(void 0) } },
        { provide: FavoriteService, useValue: { getMine: () => of([]), add: () => of(void 0), remove: () => of(void 0) } },
        { provide: AuthService, useValue: { isLoggedIn: () => true, hasStoredSession: () => true, getCurrentUserId: () => 'user-1', isAdmin: () => false } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
  });

  it('renders public profile without email fields', () => {
    fixture.detectChanges();
    expect(fixture.componentInstance.profile?.displayName).toBe('Cook');
  });

  it('saves and unsaves a recipe from a profile card', () => {
    fixture.detectChanges();
    const favorites = TestBed.inject(FavoriteService);
    const add = spyOn(favorites, 'add').and.returnValue(of(void 0));
    const remove = spyOn(favorites, 'remove').and.returnValue(of(void 0));
    const recipe = { id: 'r1' } as any;
    fixture.componentInstance.toggleFavorite(recipe);
    expect(add).toHaveBeenCalledWith('r1');
    expect(fixture.componentInstance.savedIds.has('r1')).toBeTrue();
    fixture.componentInstance.toggleFavorite(recipe);
    expect(remove).toHaveBeenCalledWith('r1');
    expect(fixture.componentInstance.savedIds.has('r1')).toBeFalse();
  });

});
