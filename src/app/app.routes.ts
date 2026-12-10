import { Routes } from '@angular/router';
import { ActivityListComponent } from './features/activities/activity-list/activity-list.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ProjectDetailComponent } from './features/projects/project-detail/project-detail.component';
import { ProjectFormComponent } from './features/projects/project-form/project-form.component';
import { ProjectListComponent } from './features/projects/project-list/project-list.component';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: DashboardComponent, title: 'Dashboard | DevTrack Pro' },
  { path: 'proyectos', component: ProjectListComponent, title: 'Proyectos | DevTrack Pro' },
  { path: 'proyectos/nuevo', component: ProjectFormComponent, title: 'Nuevo Proyecto | DevTrack Pro' },
  { path: 'proyectos/:id/editar', component: ProjectFormComponent, title: 'Editar Proyecto | DevTrack Pro' },
  { path: 'proyectos/:id', component: ProjectDetailComponent, title: 'Detalle de Proyecto | DevTrack Pro' },
  { path: 'actividades', component: ActivityListComponent, title: 'Actividades | DevTrack Pro' },
  { path: '**', redirectTo: 'dashboard' },
];
