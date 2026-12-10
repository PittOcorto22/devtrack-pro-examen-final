import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, TimeoutError, catchError, throwError, timeout } from 'rxjs';
import { Project, ProjectPayload } from '../models/project.model';

const REQUEST_TIMEOUT_MS = 8000;

@Injectable({
  providedIn: 'root',
})
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000/proyectos';

  getAll(): Observable<Project[]> {
    return this.http.get<Project[]>(this.apiUrl).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('obtener los proyectos', err))
    );
  }

  getById(id: string): Observable<Project> {
    return this.http.get<Project>(`${this.apiUrl}/${encodeURIComponent(id)}`).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('consultar el proyecto seleccionado', err))
    );
  }

  create(payload: ProjectPayload): Observable<Project> {
    return this.http.post<Project>(this.apiUrl, payload).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('registrar el proyecto', err))
    );
  }

  update(id: string, payload: ProjectPayload): Observable<Project> {
    return this.http
      .put<Project>(`${this.apiUrl}/${encodeURIComponent(id)}`, { ...payload, id })
      .pipe(
        timeout(REQUEST_TIMEOUT_MS),
        catchError((err) => this.handleError('actualizar el proyecto', err))
      );
  }

  patch(id: string, changes: Partial<ProjectPayload>): Observable<Project> {
    return this.http
      .patch<Project>(`${this.apiUrl}/${encodeURIComponent(id)}`, changes)
      .pipe(
        timeout(REQUEST_TIMEOUT_MS),
        catchError((err) => this.handleError('actualizar el estado del proyecto', err))
      );
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${encodeURIComponent(id)}`).pipe(
      timeout(REQUEST_TIMEOUT_MS),
      catchError((err) => this.handleError('eliminar el proyecto', err))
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
        message = `El proyecto solicitado no fue encontrado al intentar ${action}.`;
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
