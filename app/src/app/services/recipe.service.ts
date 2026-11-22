import { Injectable } from "@angular/core";
import { HttpClient, HttpContext, HttpParams } from "@angular/common/http";
import { Observable } from "rxjs";
import { CreateRecipe, Difficulty, Recipe, RecipeMedia } from "../models/recipe.model";
import { API_BASE_URL } from '../app-api.config';
import { HANDLE_ERROR_LOCALLY } from '../interceptors/error.interceptor';

export interface RecipeQuery {
  search?: string;
  categoryId?: string;
  cuisineId?: string;
  regionId?: string;
  isTraditional?: boolean;
  difficulty?: Difficulty;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}

export interface PagedRecipes {
    items: Recipe[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
@Injectable({
    providedIn: "root",

})

export class RecipeService {
    private apiUrl = `${API_BASE_URL}/recipes`;
    // List responses are not cached because they contain user-specific social state.

    constructor(private http: HttpClient){}

    getAll(): Observable<PagedRecipes>{
        return this.http.get<PagedRecipes>(this.apiUrl);
    }

    getById(id: string): Observable<Recipe>{
        return this.http.get<Recipe>(`${this.apiUrl}/${id}`);
    }

    updateVideo(id: string, videoUrl: string | null): Observable<Recipe> {
        return this.http.put<Recipe>(`${this.apiUrl}/${id}/video`, { videoUrl }, { context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true) });
    }

    create(recipe: CreateRecipe): Observable<Recipe> {
        return this.http.post<Recipe>(this.apiUrl , recipe);
    }
        update(id: string, data: CreateRecipe): Observable<Recipe> {
return this.http.put<Recipe>(
  `${this.apiUrl}/${id}`,
  data
);    
}

addMedia(id: string, file: File): Observable<RecipeMedia> { const data = new FormData(); data.append('file', file); return this.http.post<RecipeMedia>(`${this.apiUrl}/${id}/media`, data); }
removeMedia(id: string, mediaId: string): Observable<void> { return this.http.delete<void>(`${this.apiUrl}/${id}/media/${mediaId}`); }
setMainMedia(id: string, mediaId: string): Observable<void> { return this.http.put<void>(`${this.apiUrl}/${id}/media/${mediaId}/main`, {}); }
reorderMedia(id: string, mediaIds: string[]): Observable<void> { return this.http.put<void>(`${this.apiUrl}/${id}/media/order`, { mediaIds }); }

    delete(id: string) {
return this.http.delete(
  `${this.apiUrl}/${id}`
);
    }
    saveDraft(recipe: CreateRecipe): Observable<Recipe> { return this.http.post<Recipe>(`${API_BASE_URL}/admin/recipes/drafts`, recipe); }
    getAdminRecipes(status: 'Draft' | 'Published', page = 1, pageSize?: number): Observable<PagedRecipes> {
      let params = new HttpParams().set('status', status).set('page', page);
      if (pageSize !== undefined) params = params.set('pageSize', pageSize);
      return this.http.get<PagedRecipes>(`${API_BASE_URL}/admin/recipes/publication`, {
        params, context: new HttpContext().set(HANDLE_ERROR_LOCALLY, true)
      });
    }
    publish(id: string, handleErrorLocally = false): Observable<void> { return this.http.post<void>(`${API_BASE_URL}/admin/recipes/${id}/publish`, {}, { context: new HttpContext().set(HANDLE_ERROR_LOCALLY, handleErrorLocally) }); }
    unpublish(id: string, handleErrorLocally = false): Observable<void> { return this.http.post<void>(`${API_BASE_URL}/admin/recipes/${id}/unpublish`, {}, { context: new HttpContext().set(HANDLE_ERROR_LOCALLY, handleErrorLocally) }); }
    getMine(query: RecipeQuery): Observable<PagedRecipes> {
      let params = this.buildParams(query);

      return this.http.get<PagedRecipes>(`${this.apiUrl}/me`, { params });
    }

 getPaged(
  query: RecipeQuery
): Observable<PagedRecipes> {

  // BUILD PARAMS
  let params = this.buildParams(query);

  // API REQUEST
  return this.http.get<PagedRecipes>(

    `${this.apiUrl}/paged`,

    { params }

  ) ;
}





private buildParams(query: RecipeQuery): HttpParams {
  let params = new HttpParams();

  if (query.search) {
    params = params.set('search', query.search);
  }

  if (query.categoryId) {
    params = params.set('categoryId', query.categoryId);
  }

  if (query.cuisineId) {
    params = params.set('cuisineId', query.cuisineId);
  }

  if (query.regionId) {
    params = params.set('regionId', query.regionId);
  }

  if (query.isTraditional !== undefined && query.isTraditional !== null) {
    params = params.set('isTraditional', query.isTraditional);
  }

  if (query.difficulty) {
    params = params.set('difficulty', query.difficulty);
  }

  if (query.sortBy) {
    params = params.set('sortBy', query.sortBy);
  }

  if (query.page) {
    params = params.set('page', query.page);
  }

  if (query.pageSize) {
    params = params.set('pageSize', query.pageSize);
  }

  return params;
}

}
