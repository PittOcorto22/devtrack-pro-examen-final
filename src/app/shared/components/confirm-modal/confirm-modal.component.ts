import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  template: `
    @if (open) {
      <div class="modal-backdrop fade show"></div>
      <div
        class="modal fade show d-block"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        (click)="onBackdropClick($event)"
      >
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content border-0 shadow-lg">
            <div class="modal-header border-0 pb-0">
              <h5 class="modal-title d-flex align-items-center gap-2 fw-semibold">
                <i class="bi bi-exclamation-triangle-fill text-danger"></i>
                <span>{{ title }}</span>
              </h5>
              <button
                type="button"
                class="btn-close"
                aria-label="Cerrar"
                [disabled]="loading"
                (click)="cancelled.emit()"
              ></button>
            </div>
            <div class="modal-body py-3">
              <p class="mb-0 text-secondary">{{ message }}</p>
              @if (detail) {
                <div class="alert alert-warning py-2 px-3 mt-3 mb-0 small">
                  <i class="bi bi-info-circle me-1"></i>{{ detail }}
                </div>
              }
              @if (errorMessage) {
                <div class="alert alert-danger py-2 px-3 mt-3 mb-0 small">
                  <i class="bi bi-exclamation-octagon-fill me-1"></i>{{ errorMessage }}
                </div>
              }
            </div>
            <div class="modal-footer border-0 pt-0">
              <button
                type="button"
                class="btn btn-outline-secondary"
                [disabled]="loading"
                (click)="cancelled.emit()"
              >
                {{ cancelText }}
              </button>
              <button
                type="button"
                class="btn btn-danger"
                [disabled]="loading"
                (click)="confirmed.emit()"
              >
                @if (loading) {
                  <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                }
                {{ confirmText }}
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmModalComponent {
  @Input() open = false;
  @Input() title = 'Confirmar eliminación';
  @Input() message = '¿Estás seguro de que deseas eliminar este registro?';
  @Input() detail = '';
  @Input() confirmText = 'Eliminar';
  @Input() cancelText = 'Cancelar';
  @Input() loading = false;
  @Input() errorMessage = '';

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  onBackdropClick(event: MouseEvent): void {
    if (!this.loading && event.target === event.currentTarget) {
      this.cancelled.emit();
    }
  }
}
