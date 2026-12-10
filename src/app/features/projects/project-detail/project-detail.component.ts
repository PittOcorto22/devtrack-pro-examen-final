import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import {
  ACTIVITY_STATUSES,
  Activity,
  ActivityStatus,
} from '../../../core/models/activity.model';
import {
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
  canAddActivityToProject,
  canFinalizeProject,
  getActivityStatusBadgeClass,
  getOverdueDays,
  getPriorityBadgeClass,
  getProjectStatusBadgeClass,
  getUnfinishedActivitiesCount,
  isActivityOverdue,
  sameId,
} from '../../../core/utils/business-rules';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ActivityFormModalComponent } from '../../activities/activity-form-modal/activity-form-modal.component';

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [RouterLink, FormsModule, ActivityFormModalComponent, ConfirmModalComponent],
  templateUrl: './project-detail.component.html',
})
export class ProjectDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);
  private readonly activityService = inject(ActivityService);
  private readonly notificationService = inject(NotificationService);

  readonly projectStatuses = PROJECT_STATUSES;
  readonly activityStatuses = ACTIVITY_STATUSES;

  readonly project = signal<Project | null>(null);
  readonly allActivities = signal<Activity[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly updatingStatus = signal(false);
  readonly currentProjectId = signal<string | null>(null);

  // Modal de creación/edición de actividad
  readonly activityModalOpen = signal(false);
  readonly activityToEdit = signal<Activity | null>(null);

  // Modal de confirmación de eliminación de actividad
  readonly activityToDelete = signal<Activity | null>(null);
  readonly deletingActivity = signal(false);
  readonly deleteError = signal('');

  // Filtro local dentro del proyecto
  readonly statusFilter = signal<ActivityStatus | ''>('');
  readonly onlyOverdue = signal(false);

  readonly projectActivities = computed(() => {
    const proj = this.project();
    if (!proj) {
      return [];
    }
    return this.allActivities().filter((a) => sameId(a.proyectoId, proj.id));
  });

  readonly filteredActivities = computed(() => {
    const status = this.statusFilter();
    const overdueOnly = this.onlyOverdue();

    return this.projectActivities().filter((act) => {
      const matchesStatus = !status || act.estado === status;
      const matchesOverdue = !overdueOnly || isActivityOverdue(act);
      return matchesStatus && matchesOverdue;
    });
  });

  readonly metrics = computed<ProjectMetrics | null>(() => {
    const proj = this.project();
    if (!proj) {
      return null;
    }
    return calculateProjectMetrics(proj, this.projectActivities());
  });

  readonly canAddActivity = computed(() => canAddActivityToProject(this.project()));
  readonly unfinishedCount = computed(() =>
    getUnfinishedActivitiesCount(this.projectActivities())
  );

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/proyectos']);
      return;
    }
    this.currentProjectId.set(id);
    this.loadData(id);
  }

  retryLoad(): void {
    const id = this.currentProjectId();
    if (id) {
      this.loadData(id);
    }
  }

  loadData(projectId: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      project: this.projectService.getById(projectId),
      allActivities: this.activityService.getAll(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ project, allActivities }) => {
          this.project.set(project);
          this.allActivities.set(allActivities);
        },
        error: (err: Error) => {
          this.errorMessage.set(err.message);
          this.notificationService.error(err.message);
        },
      });
  }

  onQuickProjectStatusChange(selectEl: HTMLSelectElement): void {
    const newStatus = selectEl.value as ProjectStatus;
    const proj = this.project();
    if (!proj || proj.estado === newStatus) {
      return;
    }

    // Regla de negocio #4
    if (newStatus === 'Finalizado' && !canFinalizeProject(this.projectActivities())) {
      this.notificationService.error(
        `No se puede cambiar el proyecto a "Finalizado" mientras existan ${this.unfinishedCount()} actividad(es) Pendiente o En proceso.`,
        'Regla de negocio bloqueada'
      );
      selectEl.value = proj.estado;
      return;
    }

    this.updatingStatus.set(true);
    this.projectService
      .patch(proj.id, { estado: newStatus })
      .pipe(finalize(() => this.updatingStatus.set(false)))
      .subscribe({
        next: (updated) => {
          this.project.set(updated);
          this.notificationService.success(
            `Estado del proyecto ${updated.codigo} actualizado a "${updated.estado}".`
          );
        },
        error: (err: Error) => {
          this.notificationService.error(err.message);
          selectEl.value = proj.estado;
        },
      });
  }

  openCreateActivityModal(): void {
    const proj = this.project();
    if (!canAddActivityToProject(proj)) {
      this.notificationService.warning(
        `No se pueden registrar actividades en un proyecto con estado "${proj?.estado}".`,
        'Acción restringida'
      );
      return;
    }
    this.activityToEdit.set(null);
    this.activityModalOpen.set(true);
  }

  openEditActivityModal(activity: Activity): void {
    this.activityToEdit.set(activity);
    this.activityModalOpen.set(true);
  }

  closeActivityModal(): void {
    this.activityModalOpen.set(false);
    this.activityToEdit.set(null);
  }

  onActivitySaved(saved: Activity): void {
    this.allActivities.update((list) => {
      const exists = list.some((a) => sameId(a.id, saved.id));
      return exists ? list.map((a) => (sameId(a.id, saved.id) ? saved : a)) : [...list, saved];
    });
    this.closeActivityModal();
  }

  onQuickActivityStatusChange(activity: Activity, selectEl: HTMLSelectElement): void {
    const newStatus = selectEl.value as ActivityStatus;
    if (activity.estado === newStatus) {
      return;
    }

    const proj = this.project();
    if (proj?.estado === 'Finalizado' && newStatus !== 'Completada') {
      this.notificationService.error(
        'No se puede cambiar una actividad a Pendiente o En proceso mientras el proyecto esté Finalizado.',
        'Regla de negocio bloqueada'
      );
      selectEl.value = activity.estado;
      return;
    }

    const previousState = activity.estado;
    // Actualización optimista inmediata para recalcular el % de avance al instante
    this.allActivities.update((list) =>
      list.map((a) => (sameId(a.id, activity.id) ? { ...a, estado: newStatus } : a))
    );

    this.activityService.patch(activity.id, { estado: newStatus }).subscribe({
      next: (updated) => {
        this.allActivities.update((list) =>
          list.map((a) => (sameId(a.id, updated.id) ? updated : a))
        );
        const progress = this.metrics()?.progressPercentage ?? 0;
        this.notificationService.success(
          `Actividad ${updated.codigo} marcada como "${updated.estado}". Avance del proyecto: ${progress}%.`
        );
      },
      error: (err: Error) => {
        // Revertir cambio optimista si falla la API
        this.allActivities.update((list) =>
          list.map((a) => (sameId(a.id, activity.id) ? { ...a, estado: previousState } : a))
        );
        selectEl.value = previousState;
        this.notificationService.error(err.message);
      },
    });
  }

  requestDeleteActivity(activity: Activity): void {
    this.deleteError.set('');
    this.activityToDelete.set(activity);
  }

  cancelDeleteActivity(): void {
    if (!this.deletingActivity()) {
      this.deleteError.set('');
      this.activityToDelete.set(null);
    }
  }

  confirmDeleteActivity(): void {
    const target = this.activityToDelete();
    if (!target) {
      return;
    }

    this.deletingActivity.set(true);
    this.deleteError.set('');
    this.activityService
      .delete(target.id)
      .pipe(finalize(() => this.deletingActivity.set(false)))
      .subscribe({
        next: () => {
          this.allActivities.update((list) => list.filter((a) => !sameId(a.id, target.id)));
          const progress = this.metrics()?.progressPercentage ?? 0;
          this.notificationService.success(
            `Actividad ${target.codigo} eliminada. Nuevo avance del proyecto: ${progress}%.`
          );
          this.activityToDelete.set(null);
        },
        error: (err: Error) => {
          this.deleteError.set(err.message);
          this.notificationService.error(err.message, 'No se pudo eliminar');
        },
      });
  }

  isOverdue(activity: Activity): boolean {
    return isActivityOverdue(activity);
  }

  overdueDays(activity: Activity): number {
    return getOverdueDays(activity);
  }

  getPriorityClass(priority: Priority): string {
    return getPriorityBadgeClass(priority);
  }

  getProjectStatusClass(status: ProjectStatus): string {
    return getProjectStatusBadgeClass(status);
  }

  getActivityStatusClass(status: ActivityStatus): string {
    return getActivityStatusBadgeClass(status);
  }
}
