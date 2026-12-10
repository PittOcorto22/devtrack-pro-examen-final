import { Activity } from '../models/activity.model';
import { Project } from '../models/project.model';
import {
  areHoursValid,
  calculateProjectMetrics,
  calculateProjectProgress,
  canAddActivityToProject,
  canFinalizeProject,
  getOverdueDays,
  isActivityOverdue,
  isDateWithinProjectRange,
  isDuplicateCode,
  isValidProjectDateRange,
  validateActivityDateAgainstProject,
} from './business-rules';

describe('Reglas de Negocio - DevTrack Pro', () => {
  const sampleProject: Project = {
    id: '1',
    codigo: 'PROY-01',
    nombre: 'Plataforma Demo',
    cliente: 'Cliente Demo',
    responsable: 'Ana Martínez',
    descripcion: 'Proyecto de prueba',
    fechaInicio: '2026-09-01',
    fechaEntrega: '2027-02-28',
    prioridad: 'Alta',
    estado: 'En proceso',
  };

  it('PF-01: Debe detectar códigos duplicados ignorando mayúsculas/minúsculas y espacios, sin bloquear el propio registro al editar', () => {
    expect(isValidProjectDateRange('2026-09-01', '2026-08-15')).toBeFalse();
    expect(isValidProjectDateRange('2026-09-01', '2026-09-01')).toBeTrue();
    expect(isValidProjectDateRange('2026-09-01', '2027-02-28')).toBeTrue();

    // Duplicados con distinta capitalización y espacios (laterales o internos)
    expect(isDuplicateCode([sampleProject], 'proy-01 ')).toBeTrue();
    expect(isDuplicateCode([sampleProject], '  PROY-01')).toBeTrue();
    expect(isDuplicateCode([sampleProject], 'proy - 01')).toBeTrue();

    // Al editar su propio proyecto no debe bloquearse (incluso ante ID numérico vs string)
    expect(isDuplicateCode([sampleProject], 'proy-01 ', '1')).toBeFalse();
    expect(isDuplicateCode([{ id: 1, codigo: 'PROY-01' }], 'proy-01 ', '1')).toBeFalse();

    // Código nuevo distinto sí es válido
    expect(isDuplicateCode([sampleProject], 'PROY-02')).toBeFalse();
  });

  it('PF-02: Debe impedir registrar actividades en proyectos Cancelados o Finalizados', () => {
    expect(canAddActivityToProject({ estado: 'En proceso' })).toBeTrue();
    expect(canAddActivityToProject({ estado: 'Pendiente' })).toBeTrue();
    expect(canAddActivityToProject({ estado: 'Finalizado' })).toBeFalse();
    expect(canAddActivityToProject({ estado: 'Cancelado' })).toBeFalse();
  });

  it('PF-03: Debe impedir fechas límite anteriores al inicio o posteriores a la entrega del proyecto y validar horas', () => {
    expect(validateActivityDateAgainstProject('2026-08-31', sampleProject)).toBe('before_start');
    expect(validateActivityDateAgainstProject('2027-03-01', sampleProject)).toBe('after_end');
    expect(validateActivityDateAgainstProject('2026-09-01', sampleProject)).toBe('valid');
    expect(validateActivityDateAgainstProject('2027-02-28', sampleProject)).toBe('valid');
    expect(isDateWithinProjectRange('2026-08-31', sampleProject)).toBeFalse();
    expect(isDateWithinProjectRange('2027-03-01', sampleProject)).toBeFalse();
    expect(isDateWithinProjectRange('2026-12-15', sampleProject)).toBeTrue();

    expect(areHoursValid(0, 0)).toBeFalse();
    expect(areHoursValid(-5, 2)).toBeFalse();
    expect(areHoursValid(10, -1)).toBeFalse();
    expect(areHoursValid(10, 0)).toBeTrue();
    expect(areHoursValid(10, 12.5)).toBeTrue();
  });

  it('PF-04: Debe detectar automáticamente actividades atrasadas y calcular días de atraso', () => {
    const today = '2026-12-09';
    expect(
      isActivityOverdue({ fechaLimite: '2026-12-01', estado: 'Pendiente' }, today)
    ).toBeTrue();
    expect(
      getOverdueDays({ fechaLimite: '2026-12-01', estado: 'Pendiente' }, today)
    ).toBe(8);
    expect(
      isActivityOverdue({ fechaLimite: '2026-12-01', estado: 'Completada' }, today)
    ).toBeFalse();
    expect(
      isActivityOverdue({ fechaLimite: '2026-12-09', estado: 'En proceso' }, today)
    ).toBeFalse();
  });

  it('PF-05: Debe bloquear finalización del proyecto con actividades pendientes/en proceso y recalcular avance al completar o eliminar', () => {
    const activities: Activity[] = [
      {
        id: '101',
        codigo: 'ACT-001',
        proyectoId: '1',
        nombre: 'A1',
        responsable: 'Ana',
        fechaLimite: '2026-10-15',
        horasEstimadas: 20,
        horasReales: 18,
        prioridad: 'Alta',
        estado: 'Completada',
      },
      {
        id: '102',
        codigo: 'ACT-002',
        proyectoId: '1',
        nombre: 'A2',
        responsable: 'Luis',
        fechaLimite: '2026-11-20',
        horasEstimadas: 30,
        horasReales: 35,
        prioridad: 'Crítica',
        estado: 'En proceso',
      },
      {
        id: '103',
        codigo: 'ACT-003',
        proyectoId: '1',
        nombre: 'A3',
        responsable: 'Elena',
        fechaLimite: '2027-01-10',
        horasEstimadas: 10,
        horasReales: 0,
        prioridad: 'Media',
        estado: 'Pendiente',
      },
    ];

    // 1 de 3 completadas -> 33%, no se puede finalizar
    expect(canFinalizeProject(activities)).toBeFalse();
    expect(calculateProjectProgress(activities)).toBe(33);

    // Al eliminar una actividad pendiente (quedan 2, 1 completada -> 50%)
    const afterDelete = activities.filter((a) => a.id !== '103');
    expect(calculateProjectProgress(afterDelete)).toBe(50);

    // Al cambiar la restante a Completada (2 de 2 -> 100% y ya permite finalizar)
    const allCompleted = afterDelete.map((a) => ({ ...a, estado: 'Completada' as const }));
    expect(calculateProjectProgress(allCompleted)).toBe(100);
    expect(canFinalizeProject(allCompleted)).toBeTrue();

    // Si se eliminan todas las actividades -> 0%
    expect(calculateProjectProgress([])).toBe(0);

    const metrics = calculateProjectMetrics(sampleProject, activities, '2026-12-09');
    expect(metrics.progressPercentage).toBe(33);
    expect(metrics.overdueActivities).toBe(1);
    expect(metrics.estimatedHours).toBe(60);
    expect(metrics.actualHours).toBe(53);
  });
});
