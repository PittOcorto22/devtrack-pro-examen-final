import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { Activity } from '../../../core/models/activity.model';
import {
  PRIORITIES,
  PROJECT_STATUSES,
  Priority,
  Project,
  ProjectPayload,
  ProjectStatus,
} from '../../../core/models/project.model';
import { ActivityService } from '../../../core/services/activity.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ProjectService } from '../../../core/services/project.service';
import {
  canFinalizeProject,
  getActivitiesOutsideRange,
  getTodayIsoDate,
  getUnfinishedActivitiesCount,
  isDuplicateCode,
  isValidProjectDateRange,
  nonBlankValidator,
  normalizeCode,
} from '../../../core/utils/business-rules';

@Component({
  selector: 'app-project-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './project-form.component.html',
})
export class ProjectFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);
  private readonly activityService = inject(ActivityService);
  private readonly notificationService = inject(NotificationService);

  readonly priorities = PRIORITIES;
  readonly statuses = PROJECT_STATUSES;

  readonly isEditMode = signal(false);
  readonly projectId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);

  readonly allProjects = signal<Project[]>([]);
  readonly projectActivities = signal<Activity[]>([]);

  readonly unfinishedActivitiesCount = computed(() =>
    getUnfinishedActivitiesCount(this.projectActivities())
  );

  readonly form = this.fb.nonNullable.group(
    {
      codigo: [
        '',
        [
          Validators.required,
          nonBlankValidator(),
          Validators.maxLength(20),
          (control: AbstractControl): ValidationErrors | null =>
            this.validateUniqueCode(control),
        ],
      ],
      nombre: ['', [Validators.required, nonBlankValidator(), Validators.maxLength(120)]],
      cliente: ['', [Validators.required, nonBlankValidator(), Validators.maxLength(100)]],
      responsable: ['', [Validators.required, nonBlankValidator(), Validators.maxLength(80)]],
      descripcion: ['', [Validators.required, nonBlankValidator(), Validators.maxLength(500)]],
      fechaInicio: [getTodayIsoDate(), [Validators.required]],
      fechaEntrega: [getTodayIsoDate(), [Validators.required]],
      prioridad: ['Media' as Priority, [Validators.required]],
      estado: [
        'Pendiente' as ProjectStatus,
        [
          Validators.required,
          (control: AbstractControl): ValidationErrors | null =>
            this.validateFinalizeRule(control),
        ],
      ],
    },
    {
      validators: [(group: AbstractControl) => this.validateDatesGroup(group)],
    }
  );

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.projectId.set(id);
    }

    this.loadInitialData(id);
  }

  retryLoad(): void {
    this.loadInitialData(this.projectId());
  }

  private loadInitialData(id: string | null): void {
    this.loading.set(true);
    this.loadError.set(null);

    if (id) {
      forkJoin({
        projects: this.projectService.getAll(),
        project: this.projectService.getById(id),
        activities: this.activityService.getByProject(id),
      })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe({
          next: ({ projects, project, activities }) => {
            this.projectId.set(String(project.id));
            this.allProjects.set(projects);
            this.projectActivities.set(activities);
            this.form.patchValue({
              codigo: project.codigo,
              nombre: project.nombre,
              cliente: project.cliente,
              responsable: project.responsable,
              descripcion: project.descripcion,
              fechaInicio: project.fechaInicio,
              fechaEntrega: project.fechaEntrega,
              prioridad: project.prioridad,
              estado: project.estado,
            });
            this.form.controls.codigo.updateValueAndValidity();
            this.form.controls.estado.updateValueAndValidity();
            this.form.updateValueAndValidity();
          },
          error: (err: Error) => {
            this.loadError.set(err.message);
            this.notificationService.error(err.message);
          },
        });
    } else {
      this.projectService
        .getAll()
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe({
          next: (projects) => {
            this.allProjects.set(projects);
            this.form.controls.codigo.updateValueAndValidity();
          },
          error: (err: Error) => {
            this.loadError.set(err.message);
            this.notificationService.error(err.message);
          },
        });
    }
  }

  private validateUniqueCode(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '');
    if (!value.trim()) {
      return null;
    }
    const duplicated = isDuplicateCode(
      this.allProjects(),
      value,
      this.projectId() ?? undefined
    );
    return duplicated ? { duplicateCode: true } : null;
  }

  private validateFinalizeRule(control: AbstractControl): ValidationErrors | null {
    const status = control.value as ProjectStatus;
    if (status === 'Finalizado' && !canFinalizeProject(this.projectActivities())) {
      return {
        unfinishedActivities: {
          count: this.unfinishedActivitiesCount(),
        },
      };
    }
    return null;
  }

  private validateDatesGroup(group: AbstractControl): ValidationErrors | null {
    const fechaInicio = group.get('fechaInicio')?.value as string;
    const fechaEntrega = group.get('fechaEntrega')?.value as string;

    if (!fechaInicio || !fechaEntrega) {
      return null;
    }

    if (!isValidProjectDateRange(fechaInicio, fechaEntrega)) {
      return { invalidDateRange: true };
    }

    if (this.isEditMode() && this.projectActivities().length > 0) {
      const outside = getActivitiesOutsideRange(
        this.projectActivities(),
        fechaInicio,
        fechaEntrega
      );
      if (outside.length > 0) {
        return {
          activitiesOutsideRange: {
            count: outside.length,
            codes: outside.map((a) => a.codigo).join(', '),
          },
        };
      }
    }

    return null;
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    this.form.controls.codigo.updateValueAndValidity();
    this.form.controls.estado.updateValueAndValidity();
    this.form.updateValueAndValidity();

    if (
      this.form.controls.estado.value === 'Finalizado' &&
      !canFinalizeProject(this.projectActivities())
    ) {
      this.notificationService.error(
        `No se puede cambiar el proyecto a "Finalizado" porque aún tiene ${this.unfinishedActivitiesCount()} actividad(es) en estado Pendiente o En proceso.`,
        'Regla de negocio bloqueada'
      );
      return;
    }

    if (this.form.invalid) {
      this.notificationService.warning(
        'Revisa los campos marcados en rojo antes de guardar el proyecto.',
        'Validación requerida'
      );
      return;
    }

    const raw = this.form.getRawValue();
    const payload: ProjectPayload = {
      codigo: normalizeCode(raw.codigo),
      nombre: raw.nombre.trim(),
      cliente: raw.cliente.trim(),
      responsable: raw.responsable.trim(),
      descripcion: raw.descripcion.trim(),
      fechaInicio: raw.fechaInicio,
      fechaEntrega: raw.fechaEntrega,
      prioridad: raw.prioridad,
      estado: raw.estado,
    };

    this.saving.set(true);
    this.submitError.set(null);

    const request$ =
      this.isEditMode() && this.projectId()
        ? this.projectService.update(this.projectId()!, payload)
        : this.projectService.create(payload);

    request$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (saved) => {
        this.notificationService.success(
          this.isEditMode()
            ? `Proyecto ${saved.codigo} actualizado correctamente.`
            : `Proyecto ${saved.codigo} registrado correctamente.`
        );
        this.router.navigate(['/proyectos', saved.id]);
      },
      error: (err: Error) => {
        this.submitError.set(err.message);
        this.notificationService.error(err.message, 'Error al guardar proyecto');
      },
    });
  }

  hasFieldError(fieldName: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[fieldName];
    return control.invalid && (control.dirty || control.touched);
  }
}
