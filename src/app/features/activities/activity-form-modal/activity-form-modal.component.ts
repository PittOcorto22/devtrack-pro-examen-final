import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  ACTIVITY_STATUSES,
  Activity,
  ActivityPayload,
  ActivityStatus,
} from '../../../core/models/activity.model';
import { PRIORITIES, Priority, Project } from '../../../core/models/project.model';
import { ActivityService } from '../../../core/services/activity.service';
import { NotificationService } from '../../../core/services/notification.service';
import {
  canAddActivityToProject,
  greaterThanZeroValidator,
  isActivityOverdue,
  isDateWithinProjectRange,
  isDuplicateCode,
  nonBlankValidator,
  normalizeCode,
  sameId,
  validateActivityDateAgainstProject,
} from '../../../core/utils/business-rules';

@Component({
  selector: 'app-activity-form-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './activity-form-modal.component.html',
})
export class ActivityFormModalComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly activityService = inject(ActivityService);
  private readonly notificationService = inject(NotificationService);

  @Input() open = false;
  @Input() projects: Project[] = [];
  @Input() lockedProject: Project | null = null;
  @Input() activityToEdit: Activity | null = null;
  @Input() allActivities: Activity[] = [];

  @Output() saved = new EventEmitter<Activity>();
  @Output() closed = new EventEmitter<void>();

  readonly priorities = PRIORITIES;
  readonly statuses = ACTIVITY_STATUSES;
  readonly saving = signal(false);
  readonly submitError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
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
    proyectoId: [
      '',
      [
        Validators.required,
        (control: AbstractControl): ValidationErrors | null =>
          this.validateProjectOpenForCreation(control),
      ],
    ],
    nombre: ['', [Validators.required, nonBlankValidator(), Validators.maxLength(140)]],
    responsable: ['', [Validators.required, nonBlankValidator(), Validators.maxLength(80)]],
    fechaLimite: [
      '',
      [
        Validators.required,
        (control: AbstractControl): ValidationErrors | null =>
          this.validateDateRange(control),
      ],
    ],
    horasEstimadas: [
      8,
      [Validators.required, greaterThanZeroValidator()],
    ],
    horasReales: [
      0,
      [Validators.required, Validators.min(0)],
    ],
    prioridad: ['Media' as Priority, [Validators.required]],
    estado: [
      'Pendiente' as ActivityStatus,
      [
        Validators.required,
        (control: AbstractControl): ValidationErrors | null =>
          this.validateStatusAgainstFinalizedProject(control),
      ],
    ],
  });

  constructor() {
    this.form.controls.proyectoId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        // Revalidar de inmediato y mostrar error visual si la fecha actual queda fuera del nuevo proyecto
        this.form.controls.fechaLimite.updateValueAndValidity({ emitEvent: false });
        if (this.form.controls.fechaLimite.invalid && this.form.controls.fechaLimite.value) {
          this.form.controls.fechaLimite.markAsTouched();
        }
        this.form.controls.estado.updateValueAndValidity({ emitEvent: false });
      });
  }

  get isEditMode(): boolean {
    return this.activityToEdit !== null;
  }

  get selectedProject(): Project | null {
    if (this.lockedProject) {
      return this.lockedProject;
    }
    const id = this.form.getRawValue().proyectoId;
    return this.projects.find((p) => sameId(p.id, id)) ?? null;
  }

  get selectableProjects(): Project[] {
    if (this.lockedProject) {
      return [this.lockedProject];
    }
    return this.projects;
  }

  get willBeOverdue(): boolean {
    const fechaLimite = this.form.controls.fechaLimite.value;
    const estado = this.form.controls.estado.value;
    if (!fechaLimite) {
      return false;
    }
    return isActivityOverdue({ fechaLimite, estado });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) {
      this.resetForm();
      return;
    }

    if (this.open && changes['allActivities']) {
      this.form.controls.codigo.updateValueAndValidity({ emitEvent: false });
    }
  }

  private resetForm(): void {
    this.saving.set(false);
    this.submitError.set(null);

    if (this.activityToEdit) {
      this.form.reset({
        codigo: this.activityToEdit.codigo,
        proyectoId: this.activityToEdit.proyectoId,
        nombre: this.activityToEdit.nombre,
        responsable: this.activityToEdit.responsable,
        fechaLimite: this.activityToEdit.fechaLimite,
        horasEstimadas: this.activityToEdit.horasEstimadas,
        horasReales: this.activityToEdit.horasReales,
        prioridad: this.activityToEdit.prioridad,
        estado: this.activityToEdit.estado,
      });
    } else {
      const defaultProject =
        this.lockedProject ??
        this.projects.find((p) => canAddActivityToProject(p)) ??
        null;

      this.form.reset({
        codigo: '',
        proyectoId: defaultProject?.id ?? '',
        nombre: '',
        responsable: defaultProject?.responsable ?? '',
        fechaLimite: defaultProject?.fechaEntrega ?? '',
        horasEstimadas: 8,
        horasReales: 0,
        prioridad: 'Media',
        estado: 'Pendiente',
      });
    }

    if (this.lockedProject || this.isEditMode) {
      this.form.controls.proyectoId.disable({ emitEvent: false });
    } else {
      this.form.controls.proyectoId.enable({ emitEvent: false });
    }

    this.form.controls.codigo.updateValueAndValidity({ emitEvent: false });
    this.form.controls.proyectoId.updateValueAndValidity({ emitEvent: false });
    this.form.controls.fechaLimite.updateValueAndValidity({ emitEvent: false });
    this.form.controls.estado.updateValueAndValidity({ emitEvent: false });
    this.form.markAsUntouched();
    this.form.markAsPristine();
  }

  private validateUniqueCode(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '');
    if (!value.trim()) {
      return null;
    }
    const duplicate = isDuplicateCode(
      this.allActivities,
      value,
      this.activityToEdit?.id
    );
    return duplicate ? { duplicateCode: true } : null;
  }

  private validateProjectOpenForCreation(control: AbstractControl): ValidationErrors | null {
    if (this.isEditMode) {
      return null;
    }
    const projectId = String(control.value ?? '');
    if (!projectId) {
      return null;
    }
    const project =
      this.lockedProject && sameId(this.lockedProject.id, projectId)
        ? this.lockedProject
        : this.projects.find((p) => sameId(p.id, projectId));

    if (project && !canAddActivityToProject(project)) {
      return { projectClosed: { estado: project.estado } };
    }
    return null;
  }

  private validateDateRange(control: AbstractControl): ValidationErrors | null {
    const fechaLimite = String(control.value ?? '');
    if (!fechaLimite) {
      return null;
    }
    const project = this.selectedProject;
    if (!project) {
      return null;
    }

    const result = validateActivityDateAgainstProject(fechaLimite, project);
    if (result === 'valid') {
      return null;
    }

    return {
      outOfProjectRange: {
        reason: result,
        inicio: project.fechaInicio,
        entrega: project.fechaEntrega,
      },
    };
  }

  private validateStatusAgainstFinalizedProject(
    control: AbstractControl
  ): ValidationErrors | null {
    const project = this.selectedProject;
    const status = control.value as ActivityStatus;
    if (project?.estado === 'Finalizado' && status !== 'Completada') {
      return { projectAlreadyFinalized: true };
    }
    return null;
  }

  hasError(field: keyof typeof this.form.controls): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  onBackdropClick(event: MouseEvent): void {
    if (!this.saving() && event.target === event.currentTarget) {
      this.closed.emit();
    }
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    this.form.controls.codigo.updateValueAndValidity();
    this.form.controls.proyectoId.updateValueAndValidity();
    this.form.controls.fechaLimite.updateValueAndValidity();
    this.form.controls.estado.updateValueAndValidity();

    const project = this.selectedProject;
    if (!this.isEditMode && !canAddActivityToProject(project)) {
      this.notificationService.error(
        `No se pueden registrar actividades en un proyecto con estado "${project?.estado ?? 'inválido'}".`,
        'Regla de negocio'
      );
      return;
    }

    const raw = this.form.getRawValue();
    if (project && !isDateWithinProjectRange(raw.fechaLimite, project)) {
      this.notificationService.error(
        `La fecha límite debe estar entre ${project.fechaInicio} y ${project.fechaEntrega}.`,
        'Fecha fuera de rango'
      );
      return;
    }

    if (this.form.invalid || !project) {
      this.notificationService.warning(
        'Corrige los errores señalados en el formulario antes de guardar.',
        'Validación requerida'
      );
      return;
    }

    const payload: ActivityPayload = {
      codigo: normalizeCode(raw.codigo),
      proyectoId: project.id,
      nombre: raw.nombre.trim(),
      responsable: raw.responsable.trim(),
      fechaLimite: raw.fechaLimite.trim(),
      horasEstimadas: Number(raw.horasEstimadas),
      horasReales: Number(raw.horasReales),
      prioridad: raw.prioridad,
      estado: raw.estado,
    };

    this.saving.set(true);
    this.submitError.set(null);

    const request$ = this.activityToEdit
      ? this.activityService.update(this.activityToEdit.id, payload)
      : this.activityService.create(payload);

    request$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (savedActivity) => {
        this.notificationService.success(
          this.isEditMode
            ? `Actividad ${savedActivity.codigo} actualizada correctamente.`
            : `Actividad ${savedActivity.codigo} registrada en ${project.codigo}.`
        );
        this.saved.emit(savedActivity);
      },
      error: (err: Error) => {
        this.submitError.set(err.message);
        this.notificationService.error(err.message, 'Error al guardar actividad');
      },
    });
  }
}
