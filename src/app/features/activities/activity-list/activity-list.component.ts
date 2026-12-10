import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import {
  ACTIVITY_STATUSES,
  Activity,
  ActivityStatus,
} from '../../../core/models/activity.model';
import { PRIORITIES, Priority, Project } from '../../../core/models/project.model';
import { ActivityService } from '../../../core/services/activity.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ProjectService } from '../../../core/services/project.service';
import {
  calculateProjectProgress,
  canAddActivityToProject,
  getActivityStatusBadgeClass,
  getOverdueDays,
  getPriorityBadgeClass,
  isActivityOverdue,
  sameId,
} from '../../../core/utils/business-rules';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ActivityFormModalComponent } from '../activity-form-modal/activity-form-modal.component';

@Component({
  selector: 'app-activity-list',
  standalone: true,
  imports: [RouterLink, FormsModule, ActivityFormModalComponent, ConfirmModalComponent],
  templateUrl: './activity-list.component.html',
})
export class ActivityListComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly activityService = inject(ActivityService);
  private readonly notificationService = inject(NotificationService);

  readonly priorities = PRIORITIES;
  readonly statuses = ACTIVITY_STATUSES;

  readonly projects = signal<Project[]>([]);
  readonly activities = signal<Activity[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  // Filtros combinables
  readonly searchTerm = signal('');
  readonly selectedProjectId = signal('');
  readonly selectedResponsible = signal('');
  readonly selectedStatus = signal<ActivityStatus | ''>('');
  readonly selectedPriority = signal<Priority | ''>('');
  readonly onlyOverdue = signal(false);

  // Modales
  readonly activityModalOpen = signal(false);
  readonly activityToEdit = signal<Activity | null>(null);
  readonly activityToDelete = signal<Activity | null>(null);
  readonly deleting = signal(false);
  readonly deleteError = signal('');

  readonly projectsMap = computed(() => {
    const map = new Map<string, Project>();
    for (const p of this.projects()) {
      map.set(String(p.id), p);
    }
    return map;
  });

  readonly projectProgressMap = computed(() => {
    const map = new Map<string, number>();
    const all = this.activities();
    for (const p of this.projects()) {
      const pActs = all.filter((a) => sameId(a.proyectoId, p.id));
      map.set(String(p.id), calculateProjectProgress(pActs));
    }
    return map;
  });

  readonly hasEligibleProjects = computed(() =>
    this.projects().some((p) => canAddActivityToProject(p))
  );

  readonly responsibles = computed(() => {
    const set = new Set(this.activities().map((a) => a.responsable));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  readonly totalOverdueCount = computed(
    () => this.activities().filter((a) => isActivityOverdue(a)).length
  );

  readonly filteredActivities = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const projectId = this.selectedProjectId();
    const responsible = this.selectedResponsible();
    const status = this.selectedStatus();
    const priority = this.selectedPriority();
    const overdueOnly = this.onlyOverdue();

    return this.activities().filter((act) => {
      const proj = this.projectsMap().get(String(act.proyectoId));
      const matchesSearch =
        !search ||
        act.codigo.toLowerCase().includes(search) ||
        act.nombre.toLowerCase().includes(search) ||
        act.responsable.toLowerCase().includes(search) ||
        (proj?.nombre.toLowerCase().includes(search) ?? false);

      const matchesProject = !projectId || act.proyectoId === projectId;
      const matchesResponsible = !responsible || act.responsable === responsible;
      const matchesStatus = !status || act.estado === status;
      const matchesPriority = !priority || act.prioridad === priority;
      const matchesOverdue = !overdueOnly || isActivityOverdue(act);

      return (
        matchesSearch &&
        matchesProject &&
        matchesResponsible &&
        matchesStatus &&
        matchesPriority &&
        matchesOverdue
      );
    });
  });

  readonly hasActiveFilters = computed(
    () =>
      !!this.searchTerm().trim() ||
      !!this.selectedProjectId() ||
      !!this.selectedResponsible() ||
      !!this.selectedStatus() ||
      !!this.selectedPriority() ||
      this.onlyOverdue()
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
          this.notificationService.error(err.message);
        },
      });
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.selectedProjectId.set('');
    this.selectedResponsible.set('');
    this.selectedStatus.set('');
    this.selectedPriority.set('');
    this.onlyOverdue.set(false);
  }

  openCreateModal(): void {
    if (!this.hasEligibleProjects()) {
      this.notificationService.warning(
        'No existen proyectos activos o pendientes donde registrar actividades.',
        'Regla de negocio'
      );
      return;
    }
    this.activityToEdit.set(null);
    this.activityModalOpen.set(true);
  }

  openEditModal(activity: Activity): void {
    this.activityToEdit.set(activity);
    this.activityModalOpen.set(true);
  }

  closeModal(): void {
    this.activityModalOpen.set(false);
    this.activityToEdit.set(null);
  }

  onActivitySaved(saved: Activity): void {
    this.activities.update((list) => {
      const exists = list.some((a) => sameId(a.id, saved.id));
      return exists ? list.map((a) => (sameId(a.id, saved.id) ? saved : a)) : [...list, saved];
    });
    this.closeModal();
  }

  onQuickStatusChange(activity: Activity, selectEl: HTMLSelectElement): void {
    const newStatus = selectEl.value as ActivityStatus;
    if (activity.estado === newStatus) {
      return;
    }

    const parentProject = this.getProject(activity.proyectoId);
    if (parentProject?.estado === 'Finalizado' && newStatus !== 'Completada') {
      this.notificationService.error(
        `El proyecto ${parentProject.codigo} está Finalizado; cambia primero su estado para reabrir esta actividad.`,
        'Regla de negocio bloqueada'
      );
      selectEl.value = activity.estado;
      return;
    }

    const previousState = activity.estado;
    // Actualización optimista inmediata para recalcular el % de avance del proyecto al instante
    this.activities.update((list) =>
      list.map((a) => (sameId(a.id, activity.id) ? { ...a, estado: newStatus } : a))
    );

    this.activityService.patch(activity.id, { estado: newStatus }).subscribe({
      next: (updated) => {
        this.activities.update((list) =>
          list.map((a) => (sameId(a.id, updated.id) ? updated : a))
        );
        const progress = this.getProjectProgress(updated.proyectoId);
        this.notificationService.success(
          `Actividad ${updated.codigo} actualizada a "${updated.estado}". Avance del proyecto: ${progress}%.`
        );
      },
      error: (err: Error) => {
        this.activities.update((list) =>
          list.map((a) => (sameId(a.id, activity.id) ? { ...a, estado: previousState } : a))
        );
        selectEl.value = previousState;
        this.notificationService.error(err.message);
      },
    });
  }

  requestDelete(activity: Activity): void {
    this.deleteError.set('');
    this.activityToDelete.set(activity);
  }

  cancelDelete(): void {
    if (!this.deleting()) {
      this.deleteError.set('');
      this.activityToDelete.set(null);
    }
  }

  confirmDelete(): void {
    const target = this.activityToDelete();
    if (!target) {
      return;
    }
    this.deleting.set(true);
    this.deleteError.set('');
    this.activityService
      .delete(target.id)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => {
          this.activities.update((list) => list.filter((a) => !sameId(a.id, target.id)));
          const progress = this.getProjectProgress(target.proyectoId);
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

  getProject(proyectoId: string): Project | undefined {
    return this.projectsMap().get(String(proyectoId));
  }

  getProjectProgress(proyectoId: string): number {
    return this.projectProgressMap().get(String(proyectoId)) ?? 0;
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

  getStatusClass(status: ActivityStatus): string {
    return getActivityStatusBadgeClass(status);
  }
}
