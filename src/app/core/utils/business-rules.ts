import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Activity, ActivityStatus } from '../models/activity.model';
import { Priority, Project, ProjectMetrics, ProjectStatus } from '../models/project.model';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ActivityDateRangeResult = 'valid' | 'before_start' | 'after_end' | 'invalid_date';

/**
 * Devuelve la fecha actual local en formato YYYY-MM-DD sin desfases de zona horaria UTC.
 */
export function getTodayIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Compara dos identificadores internos de forma segura ante diferencias string/number de JSON Server.
 */
export function sameId(
  a: string | number | null | undefined,
  b: string | number | null | undefined
): boolean {
  if (a === null || a === undefined || b === null || b === undefined) {
    return false;
  }
  return String(a) === String(b);
}

/**
 * Normaliza un código para almacenamiento/presentación (sin espacios laterales y en mayúsculas).
 */
export function normalizeCode(code: string | null | undefined): string {
  return (code ?? '').trim().toUpperCase();
}

/**
 * Normaliza un código para comparación de duplicados ignorando mayúsculas/minúsculas y cualquier espacio.
 * Ej: "PROY-01", "proy-01 ", " proy-01" y "PROY - 01" se normalizan a "PROY-01".
 */
export function normalizeCodeForComparison(code: string | null | undefined): string {
  return (code ?? '').replace(/\s+/g, '').toUpperCase();
}

export function isDuplicateCode<T extends { id?: string | number; codigo: string }>(
  items: T[],
  code: string,
  excludeId?: string | number
): boolean {
  const normalized = normalizeCodeForComparison(code);
  if (!normalized) {
    return false;
  }
  return items.some(
    (item) =>
      normalizeCodeForComparison(item.codigo) === normalized &&
      !sameId(item.id, excludeId)
  );
}

/**
 * Verifica que una cadena tenga formato estricto YYYY-MM-DD y corresponda a una fecha calendario válida.
 */
export function isValidIsoDate(value: string | null | undefined): boolean {
  const trimmed = (value ?? '').trim();
  if (!ISO_DATE_PATTERN.test(trimmed)) {
    return false;
  }
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Regla de Proyectos: la fecha de entrega no puede ser anterior a la fecha de inicio.
 */
export function isValidProjectDateRange(fechaInicio: string, fechaEntrega: string): boolean {
  if (!fechaInicio || !fechaEntrega) {
    return true;
  }
  if (!isValidIsoDate(fechaInicio) || !isValidIsoDate(fechaEntrega)) {
    return false;
  }
  return fechaEntrega.trim() >= fechaInicio.trim();
}

/**
 * Regla #1: No permitir registrar actividades en proyectos Cancelados o Finalizados.
 */
export function canAddActivityToProject(project: Pick<Project, 'estado'> | null | undefined): boolean {
  if (!project) {
    return false;
  }
  return project.estado !== 'Cancelado' && project.estado !== 'Finalizado';
}

/**
 * Evalúa la fecha límite de una actividad respecto al rango [fechaInicio, fechaEntrega] de su proyecto.
 */
export function validateActivityDateAgainstProject(
  fechaLimite: string,
  project: Pick<Project, 'fechaInicio' | 'fechaEntrega'> | null | undefined
): ActivityDateRangeResult {
  if (
    !isValidIsoDate(fechaLimite) ||
    !project ||
    !isValidIsoDate(project.fechaInicio) ||
    !isValidIsoDate(project.fechaEntrega)
  ) {
    return 'invalid_date';
  }
  const due = fechaLimite.trim();
  const start = project.fechaInicio.trim();
  const end = project.fechaEntrega.trim();

  if (due < start) {
    return 'before_start';
  }
  if (due > end) {
    return 'after_end';
  }
  return 'valid';
}

/**
 * Regla #2: La fecha límite de la actividad debe estar dentro del rango [fechaInicio, fechaEntrega].
 */
export function isDateWithinProjectRange(
  fechaLimite: string,
  project: Pick<Project, 'fechaInicio' | 'fechaEntrega'> | null | undefined
): boolean {
  return validateActivityDateAgainstProject(fechaLimite, project) === 'valid';
}

/**
 * Regla #3: Detectar automáticamente si una actividad está atrasada
 * (supera su fecha límite y no está Completada).
 */
export function isActivityOverdue(
  activity: Pick<Activity, 'fechaLimite' | 'estado'>,
  todayIso: string = getTodayIsoDate()
): boolean {
  if (!isValidIsoDate(activity.fechaLimite) || activity.estado === 'Completada') {
    return false;
  }
  return activity.fechaLimite.trim() < todayIso;
}

/**
 * Calcula cuántos días de atraso tiene una actividad vencida.
 */
export function getOverdueDays(
  activity: Pick<Activity, 'fechaLimite' | 'estado'>,
  todayIso: string = getTodayIsoDate()
): number {
  if (!isActivityOverdue(activity, todayIso)) {
    return 0;
  }
  const [y1, m1, d1] = activity.fechaLimite.trim().split('-').map(Number);
  const [y2, m2, d2] = todayIso.split('-').map(Number);
  const dueMs = Date.UTC(y1, m1 - 1, d1);
  const todayMs = Date.UTC(y2, m2 - 1, d2);
  return Math.max(1, Math.round((todayMs - dueMs) / (1000 * 60 * 60 * 24)));
}

/**
 * Regla #4: Impedir que un proyecto cambie a Finalizado si tiene actividades Pendiente o En proceso.
 */
export function getUnfinishedActivitiesCount(
  activities: Pick<Activity, 'estado'>[]
): number {
  return activities.filter(
    (act) => act.estado === 'Pendiente' || act.estado === 'En proceso'
  ).length;
}

export function canFinalizeProject(activities: Pick<Activity, 'estado'>[]): boolean {
  return getUnfinishedActivitiesCount(activities) === 0;
}

/**
 * Regla #5: Horas estimadas > 0 y horas reales >= 0.
 */
export function areHoursValid(horasEstimadas: number, horasReales: number): boolean {
  return (
    Number.isFinite(horasEstimadas) &&
    Number.isFinite(horasReales) &&
    horasEstimadas > 0 &&
    horasReales >= 0
  );
}

/**
 * Regla #6: Calcular porcentaje de avance de un proyecto según actividades completadas.
 */
export function calculateProjectProgress(activities: Pick<Activity, 'estado'>[]): number {
  if (activities.length === 0) {
    return 0;
  }
  const completed = activities.filter((act) => act.estado === 'Completada').length;
  return Math.round((completed / activities.length) * 100);
}

/**
 * Verifica si existen actividades cuya fecha límite quedaría fuera de un nuevo rango de fechas del proyecto.
 */
export function getActivitiesOutsideRange(
  activities: Activity[],
  fechaInicio: string,
  fechaEntrega: string
): Activity[] {
  if (!isValidIsoDate(fechaInicio) || !isValidIsoDate(fechaEntrega)) {
    return [];
  }
  return activities.filter(
    (act) => !isDateWithinProjectRange(act.fechaLimite, { fechaInicio, fechaEntrega })
  );
}

/**
 * Calcula métricas completas de avance, atrasos y horas para un proyecto.
 */
export function calculateProjectMetrics(
  project: Project,
  projectActivities: Activity[],
  todayIso: string = getTodayIsoDate()
): ProjectMetrics {
  const totalActivities = projectActivities.length;
  const completedActivities = projectActivities.filter((a) => a.estado === 'Completada').length;
  const pendingActivities = projectActivities.filter((a) => a.estado === 'Pendiente').length;
  const inProgressActivities = projectActivities.filter((a) => a.estado === 'En proceso').length;
  const overdueActivities = projectActivities.filter((a) =>
    isActivityOverdue(a, todayIso)
  ).length;

  const estimatedHours = Number(
    projectActivities.reduce((sum, act) => sum + Number(act.horasEstimadas || 0), 0).toFixed(2)
  );
  const actualHours = Number(
    projectActivities.reduce((sum, act) => sum + Number(act.horasReales || 0), 0).toFixed(2)
  );

  return {
    project,
    totalActivities,
    completedActivities,
    pendingActivities,
    inProgressActivities,
    overdueActivities,
    progressPercentage: calculateProjectProgress(projectActivities),
    estimatedHours,
    actualHours,
    hoursDifference: Number((actualHours - estimatedHours).toFixed(2)),
  };
}

/**
 * Validador Reactive Forms para impedir cadenas vacías o de solo espacios.
 */
export function nonBlankValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (control.value === null || control.value === undefined) {
      return null;
    }
    const isWhitespace = String(control.value).trim().length === 0;
    return isWhitespace ? { blank: true } : null;
  };
}

/**
 * Validador Reactive Forms para números estrictamente mayores a 0.
 */
export function greaterThanZeroValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (control.value === null || control.value === undefined || control.value === '') {
      return null;
    }
    const num = Number(control.value);
    return Number.isFinite(num) && num > 0 ? null : { greaterThanZero: true };
  };
}

/**
 * Clases visuales consistentes para badges de prioridad y estado.
 */
export function getPriorityBadgeClass(priority: Priority): string {
  switch (priority) {
    case 'Crítica':
      return 'bg-danger text-white';
    case 'Alta':
      return 'bg-warning text-dark';
    case 'Media':
      return 'bg-info text-dark';
    case 'Baja':
      return 'bg-secondary text-white';
  }
}

export function getProjectStatusBadgeClass(status: ProjectStatus): string {
  switch (status) {
    case 'En proceso':
      return 'bg-primary text-white';
    case 'Finalizado':
      return 'bg-success text-white';
    case 'Pendiente':
      return 'bg-warning-subtle text-warning-emphasis border border-warning-subtle';
    case 'Cancelado':
      return 'bg-dark text-white';
  }
}

export function getActivityStatusBadgeClass(status: ActivityStatus): string {
  switch (status) {
    case 'Completada':
      return 'bg-success text-white';
    case 'En proceso':
      return 'bg-primary text-white';
    case 'Pendiente':
      return 'bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle';
  }
}
