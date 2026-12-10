export type Priority = 'Baja' | 'Media' | 'Alta' | 'Crítica';
export type ProjectStatus = 'Pendiente' | 'En proceso' | 'Finalizado' | 'Cancelado';

export const PRIORITIES: Priority[] = ['Baja', 'Media', 'Alta', 'Crítica'];
export const PROJECT_STATUSES: ProjectStatus[] = [
  'Pendiente',
  'En proceso',
  'Finalizado',
  'Cancelado',
];

export interface Project {
  id: string;
  codigo: string;
  nombre: string;
  cliente: string;
  responsable: string;
  descripcion: string;
  fechaInicio: string; // Formato ISO local YYYY-MM-DD
  fechaEntrega: string; // Formato ISO local YYYY-MM-DD
  prioridad: Priority;
  estado: ProjectStatus;
}

export type ProjectPayload = Omit<Project, 'id'>;

export interface ProjectMetrics {
  project: Project;
  totalActivities: number;
  completedActivities: number;
  pendingActivities: number;
  inProgressActivities: number;
  overdueActivities: number;
  progressPercentage: number;
  estimatedHours: number;
  actualHours: number;
  hoursDifference: number;
}
