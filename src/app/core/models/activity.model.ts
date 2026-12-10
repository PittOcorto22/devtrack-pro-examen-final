import { Priority } from './project.model';

export type ActivityStatus = 'Pendiente' | 'En proceso' | 'Completada';

export const ACTIVITY_STATUSES: ActivityStatus[] = [
  'Pendiente',
  'En proceso',
  'Completada',
];

export interface Activity {
  id: string;
  codigo: string;
  proyectoId: string;
  nombre: string;
  responsable: string;
  fechaLimite: string; // Formato ISO local YYYY-MM-DD
  horasEstimadas: number;
  horasReales: number;
  prioridad: Priority;
  estado: ActivityStatus;
}

export type ActivityPayload = Omit<Activity, 'id'>;
