import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin, of, switchMap } from 'rxjs';
import { Activity } from '../../../core/models/activity.model';
import {
  PRIORITIES,
  PROJECT_STATUSES,
  Priority,
  Project,
  ProjectMetrics,
  ProjectStatus,
} from '../../../core/models/project.model';
import { ActivityService } from '../../../core/services/activity.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ProjectService } from '../../../core/services/project.service';
import {
  calculateProjectMetrics,
  getPriorityBadgeClass,
  getProjectStatusBadgeClass,
  sameId,
} from '../../../core/utils/business-rules';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-project-list',
  standalone: true,
  imports: [RouterLink, FormsModule, ConfirmModalComponent],
  templateUrl: './project-list.component.html',
})
export class ProjectListComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly activityService = inject(ActivityService);
  private readonly notificationService = inject(NotificationService);

  readonly priorities = PRIORITIES;
  readonly statuses = PROJECT_STATUSES;

  readonly projects = signal<Project[]>([]);
  readonly activities = signal<Activity[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  // Filtros combinables
  readonly searchTerm = signal('');
  readonly selectedResponsible = signal('');
  readonly selectedStatus = signal<ProjectStatus | ''>('');
  readonly selectedPriority = signal<Priority | ''>('');

  // Modal de confirmación de eliminación
  readonly projectToDelete = signal<ProjectMetrics | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal('');

  readonly responsibles = computed(() => {
    const names = new Set(this.projects().map((p) => p.responsable));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  });

  readonly projectMetricsList = computed<ProjectMetrics[]>(() => {
    const allActivities = this.activities();
    return this.projects().map((project) => {
      const projectActivities = allActivities.filter((a) => sameId(a.proyectoId, project.id));
      return calculateProjectMetrics(project, projectActivities);
    });
  });

  readonly filteredProjects = computed<ProjectMetrics[]>(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const responsible = this.selectedResponsible();
    const status = this.selectedStatus();
    const priority = this.selectedPriority();

    return this.projectMetricsList().filter(({ project }) => {
      const matchesSearch =
        !search ||
        project.codigo.toLowerCase().includes(search) ||
        project.nombre.toLowerCase().includes(search) ||
        project.cliente.toLowerCase().includes(search) ||
        project.responsable.toLowerCase().includes(search);

      const matchesResponsible = !responsible || project.responsable === responsible;
      const matchesStatus = !status || project.estado === status;
      const matchesPriority = !priority || project.prioridad === priority;

      return matchesSearch && matchesResponsible && matchesStatus && matchesPriority;
    });
  });

  readonly hasActiveFilters = computed(
    () =>
      !!this.searchTerm().trim() ||
      !!this.selectedResponsible() ||
      !!this.selectedStatus() ||
      !!this.selectedPriority()
  );

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      projects: this.projectService.getAll(),
      activities: this.activityService.getAll(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ projects, activities }) => {
          this.projects.set(projects);
          this.activities.set(activities);
        },
        error: (err: Error) => {
          this.errorMessage.set(err.message);
          this.notificationService.error(err.message, 'Error de conexión');
        },
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.selectedResponsible.set('');
    this.selectedStatus.set('');
    this.selectedPriority.set('');
  }

  requestDelete(metrics: ProjectMetrics): void {
    this.deleteError.set('');
    this.projectToDelete.set(metrics);
  }

  cancelDelete(): void {
    if (!this.deleting()) {
      this.deleteError.set('');
      this.projectToDelete.set(null);
    }
  }

  confirmDelete(): void {
    const target = this.projectToDelete();
    if (!target) {
      return;
    }

    this.deleting.set(true);
    this.deleteError.set('');
    const projectActivities = this.activities().filter((act) =>
      sameId(act.proyectoId, target.project.id)
    );

    const deleteActivities$ =
      projectActivities.length > 0
        ? forkJoin(projectActivities.map((act) => this.activityService.delete(act.id)))
        : of([]);

    deleteActivities$
      .pipe(
        switchMap(() => this.projectService.delete(target.project.id)),
        finalize(() => this.deleting.set(false))
      )
      .subscribe({
        next: () => {
          this.projects.update((list) =>
            list.filter((p) => !sameId(p.id, target.project.id))
          );
          this.activities.update((list) =>
            list.filter((a) => !sameId(a.proyectoId, target.project.id))
          );
          this.notificationService.success(
            `Proyecto "${target.project.codigo} - ${target.project.nombre}" eliminado correctamente.`
          );
          this.projectToDelete.set(null);
        },
        error: (err: Error) => {
          this.deleteError.set(err.message);
          this.notificationService.error(err.message, 'No se pudo eliminar');
        },
      });
  }

  getPriorityClass(priority: Priority): string {
    return getPriorityBadgeClass(priority);
  }

  getStatusClass(status: ProjectStatus): string {
    return getProjectStatusBadgeClass(status);
  }

  getProgressBarClass(progress: number): string {
    if (progress === 100) {
      return 'bg-success';
    }
    if (progress >= 50) {
      return 'bg-primary';
    }
    if (progress > 0) {
      return 'bg-info';
    }
    return 'bg-secondary';
  }
}
