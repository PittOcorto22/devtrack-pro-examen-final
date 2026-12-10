import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import Chart from 'chart.js/auto';
import { finalize, forkJoin } from 'rxjs';
import { Activity } from '../../core/models/activity.model';
import {
  PRIORITIES,
  PROJECT_STATUSES,
  Priority,
  Project,
  ProjectMetrics,
  ProjectStatus,
} from '../../core/models/project.model';
import { ActivityService } from '../../core/services/activity.service';
import { NotificationService } from '../../core/services/notification.service';
import { ProjectService } from '../../core/services/project.service';
import {
  calculateProjectMetrics,
  getOverdueDays,
  getPriorityBadgeClass,
  getProjectStatusBadgeClass,
  isActivityOverdue,
  sameId,
} from '../../core/utils/business-rules';

interface OverdueAlertItem {
  activity: Activity;
  project: Project | undefined;
  overdueDays: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly projectService = inject(ProjectService);
  private readonly activityService = inject(ActivityService);
  private readonly notificationService = inject(NotificationService);

  readonly progressCanvas = viewChild<ElementRef<HTMLCanvasElement>>('progressCanvas');
  readonly hoursCanvas = viewChild<ElementRef<HTMLCanvasElement>>('hoursCanvas');

  private progressChart: Chart | null = null;
  private hoursChart: Chart | null = null;

  readonly priorities = PRIORITIES;
  readonly projectStatuses = PROJECT_STATUSES;

  readonly projects = signal<Project[]>([]);
  readonly activities = signal<Activity[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  // Filtros combinables: responsable, estado, prioridad
  readonly selectedResponsible = signal('');
  readonly selectedStatus = signal<ProjectStatus | ''>('');
  readonly selectedPriority = signal<Priority | ''>('');

  readonly allResponsibles = computed(() => {
    const names = new Set<string>();
    for (const p of this.projects()) {
      names.add(p.responsable);
    }
    for (const a of this.activities()) {
      names.add(a.responsable);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  });

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (this.selectedResponsible()) count++;
    if (this.selectedStatus()) count++;
    if (this.selectedPriority()) count++;
    return count;
  });

  readonly hasActiveFilters = computed(() => this.activeFilterCount() > 0);

  readonly projectsMap = computed(() => {
    const map = new Map<string, Project>();
    for (const p of this.projects()) {
      map.set(String(p.id), p);
    }
    return map;
  });

  /**
   * Proyectos filtrados combinando simultáneamente responsable (líder o integrante con actividades),
   * estado y prioridad.
   */
  readonly filteredProjectMetrics = computed<ProjectMetrics[]>(() => {
    const responsible = this.selectedResponsible();
    const status = this.selectedStatus();
    const priority = this.selectedPriority();
    const allActs = this.activities();

    return this.projects()
      .filter((project) => {
        const projectActs = allActs.filter((a) => sameId(a.proyectoId, project.id));
        const matchesResponsible =
          !responsible ||
          project.responsable === responsible ||
          projectActs.some((a) => a.responsable === responsible);
        const matchesStatus = !status || project.estado === status;
        const matchesPriority = !priority || project.prioridad === priority;
        return matchesResponsible && matchesStatus && matchesPriority;
      })
      .map((project) => {
        const projectActs = allActs.filter((a) => sameId(a.proyectoId, project.id));
        return calculateProjectMetrics(project, projectActs);
      });
  });

  // KPIs en tiempo real
  readonly totalProjects = computed(() => this.filteredProjectMetrics().length);

  readonly activeProjects = computed(
    () =>
      this.filteredProjectMetrics().filter((m) => m.project.estado === 'En proceso').length
  );

  readonly finalizedProjects = computed(
    () =>
      this.filteredProjectMetrics().filter((m) => m.project.estado === 'Finalizado').length
  );

  readonly totalEstimatedHours = computed(() =>
    Number(
      this.filteredProjectMetrics()
        .reduce((acc, m) => acc + m.estimatedHours, 0)
        .toFixed(1)
    )
  );

  readonly totalActualHours = computed(() =>
    Number(
      this.filteredProjectMetrics()
        .reduce((acc, m) => acc + m.actualHours, 0)
        .toFixed(1)
    )
  );

  readonly averageProgress = computed(() => {
    const list = this.filteredProjectMetrics();
    if (list.length === 0) {
      return 0;
    }
    const sum = list.reduce((acc, m) => acc + m.progressPercentage, 0);
    return Math.round(sum / list.length);
  });

  /**
   * Actividades atrasadas consistentes con los proyectos filtrados y los filtros activos.
   */
  readonly overdueAlerts = computed<OverdueAlertItem[]>(() => {
    const visibleProjectIds = new Set(
      this.filteredProjectMetrics().map((m) => String(m.project.id))
    );
    const responsible = this.selectedResponsible();
    const priority = this.selectedPriority();
    const map = this.projectsMap();

    return this.activities()
      .filter((act) => {
        if (!visibleProjectIds.has(String(act.proyectoId))) {
          return false;
        }
        if (!isActivityOverdue(act)) {
          return false;
        }
        if (responsible && act.responsable !== responsible) {
          const proj = map.get(String(act.proyectoId));
          if (proj?.responsable !== responsible) {
            return false;
          }
        }
        if (priority) {
          const proj = map.get(String(act.proyectoId));
          if (act.prioridad !== priority && proj?.prioridad !== priority) {
            return false;
          }
        }
        return true;
      })
      .map((activity) => ({
        activity,
        project: map.get(String(activity.proyectoId)),
        overdueDays: getOverdueDays(activity),
      }))
      .sort((a, b) => b.overdueDays - a.overdueDays);
  });

  /**
   * Mapa de conteo de atrasos por proyecto sincronizado 100% con overdueAlerts y el KPI.
   */
  readonly filteredOverdueCountByProject = computed(() => {
    const counts = new Map<string, number>();
    for (const alert of this.overdueAlerts()) {
      const key = String(alert.activity.proyectoId);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  });

  readonly totalOverdueActivities = computed(() => this.overdueAlerts().length);

  constructor() {
    effect((onCleanup) => {
      const metrics = this.filteredProjectMetrics();
      const progressEl = this.progressCanvas()?.nativeElement;
      const hoursEl = this.hoursCanvas()?.nativeElement;
      const isLoading = this.loading();

      if (isLoading || metrics.length === 0) {
        this.destroyCharts();
        return;
      }

      if (progressEl) {
        this.renderProgressChart(progressEl, metrics);
      } else {
        this.destroyProgressChart();
      }

      if (hoursEl) {
        this.renderHoursChart(hoursEl, metrics);
      } else {
        this.destroyHoursChart();
      }

      onCleanup(() => {
        this.destroyCharts();
      });
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroyCharts();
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
          this.notificationService.error(err.message, 'Error al cargar el dashboard');
        },
      });
  }

  clearFilters(): void {
    this.selectedResponsible.set('');
    this.selectedStatus.set('');
    this.selectedPriority.set('');
  }

  getFilteredProjectOverdueCount(projectId: string): number {
    return this.filteredOverdueCountByProject().get(String(projectId)) ?? 0;
  }

  private renderProgressChart(
    canvas: HTMLCanvasElement,
    metrics: ProjectMetrics[]
  ): void {
    this.destroyProgressChart();
    Chart.getChart(canvas)?.destroy();

    const labels = metrics.map(
      (m) =>
        `${m.project.codigo} (${m.project.nombre.slice(0, 18)}${m.project.nombre.length > 18 ? '…' : ''})`
    );
    const values = metrics.map((m) => m.progressPercentage);
    const colors = values.map((val) => {
      if (val === 100) return 'rgba(25, 135, 84, 0.85)';
      if (val >= 50) return 'rgba(37, 99, 235, 0.85)';
      if (val > 0) return 'rgba(14, 165, 233, 0.85)';
      return 'rgba(148, 163, 184, 0.75)';
    });

    this.progressChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Avance (%)',
            data: values,
            backgroundColor: colors,
            borderRadius: 6,
            maxBarThickness: 44,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Avance: ${ctx.parsed.y ?? 0}%`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            ticks: {
              callback: (value) => `${value}%`,
            },
          },
        },
      },
    });
  }

  private renderHoursChart(
    canvas: HTMLCanvasElement,
    metrics: ProjectMetrics[]
  ): void {
    this.destroyHoursChart();
    Chart.getChart(canvas)?.destroy();

    const labels = metrics.map((m) => m.project.codigo);
    const estimated = metrics.map((m) => m.estimatedHours);
    const actual = metrics.map((m) => m.actualHours);

    this.hoursChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Horas Estimadas',
            data: estimated,
            backgroundColor: 'rgba(59, 130, 246, 0.82)',
            borderRadius: 5,
            maxBarThickness: 34,
          },
          {
            label: 'Horas Reales',
            data: actual,
            backgroundColor: 'rgba(249, 115, 22, 0.85)',
            borderRadius: 5,
            maxBarThickness: 34,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        plugins: {
          legend: {
            position: 'top',
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y ?? 0} h`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (value) => `${value}h`,
            },
          },
        },
      },
    });
  }

  private destroyCharts(): void {
    this.destroyProgressChart();
    this.destroyHoursChart();
  }

  private destroyProgressChart(): void {
    if (this.progressChart) {
      this.progressChart.destroy();
      this.progressChart = null;
    }
  }

  private destroyHoursChart(): void {
    if (this.hoursChart) {
      this.hoursChart.destroy();
      this.hoursChart = null;
    }
  }

  getPriorityClass(priority: Priority): string {
    return getPriorityBadgeClass(priority);
  }

  getProjectStatusClass(status: ProjectStatus): string {
    return getProjectStatusBadgeClass(status);
  }
}
