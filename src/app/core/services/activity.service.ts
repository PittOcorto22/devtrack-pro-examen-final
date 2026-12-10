import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, TimeoutError, catchError, throwError, timeout } from 'rxjs';
import { Activity, ActivityPayload } from '../models/activity.model';

const REQUEST_TIMEOUT_MS = 8000;

@Injectable({
  providedIn: 'root',
})
export class ActivityService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000/actividades';

  getAll(): Observable<Activity[]> {
    return this.http.get<Activity[]>(this.apiUrl).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('obtener las actividades', err))
    );
  }

  getByProject(proyectoId: string): Observable<Activity[]> {
    const params = new HttpParams().set('proyectoId', proyectoId);
    return this.http.get<Activity[]>(this.apiUrl, { params }).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('obtener las actividades del proyecto', err))
    );
  }

  create(payload: ActivityPayload): Observable<Activity> {
    return this.http.post<Activity>(this.apiUrl, payload).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('registrar la actividad', err))
    );
  }

  update(id: string, payload: ActivityPayload): Observable<Activity> {
    return this.http
      .put<Activity>(`${this.apiUrl}/${encodeURIComponent(id)}`, { ...payload, id })
      .pipe(
        timeout(REQUEST_TIMEOUT_MS),
        catchError((err) => this.handleError('actualizar la actividad', err))
      );
  }

  patch(id: string, changes: Partial<ActivityPayload>): Observable<Activity> {
    return this.http
      .patch<Activity>(`${this.apiUrl}/${encodeURIComponent(id)}`, changes)
      .pipe(
        timeout(REQUEST_TIMEOUT_MS),
        catchError((err) => this.handleError('actualizar el estado de la actividad', err))
      );
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('eliminar la actividad', err))
    );
  }

  private handleError(action: string, error: unknown): Observable<never> {
    let message = `No se pudo ${action}.`;

    if (error instanceof TimeoutError) {
      message =
        'Tiempo de espera agotado al conectar con la API REST (http://localhost:3000). Verifica que JSON Server esté en ejecución (npm run api).';
    } else if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        message =
          'No se puede conectar con la API REST (http://localhost:3000). Verifica que JSON Server esté en ejecución (npm run api).';
      } else if (error.status === 404) {
        message = `La actividad solicitada no fue encontrada al intentar ${action}.`;
      } else if (error.status === 400) {
        message = `Los datos enviados no son válidos al intentar ${action}.`;
      } else if (error.status >= 500) {
        message = `Error interno del servidor (${error.status}) al intentar ${action}.`;
      } else {
        message = `Error al ${action}: ${error.status} ${error.statusText || ''}`.trim();
      }
    }

    return throwError(() => new Error(message));
  }
}
