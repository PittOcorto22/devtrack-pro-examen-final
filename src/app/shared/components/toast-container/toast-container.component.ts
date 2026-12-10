import { Component, inject } from '@angular/core';
import { NotificationService, ToastType } from '../../../core/services/notification.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <div
      class="toast-container position-fixed top-0 end-0 p-3"
      style="z-index: 1090; max-width: 400px;"
      aria-live="polite"
      aria-atomic="true"
    >
      @for (toast of notificationService.toasts(); track toast.id) {
        <div
          class="toast show border-0 shadow mb-2 overflow-hidden"
          role="alert"
        >
          <div class="d-flex align-items-start p-3" [class]="getContainerClass(toast.type)">
            <i class="bi fs-5 me-2 mt-1" [class]="getIconClass(toast.type)"></i>
            <div class="flex-grow-1">
              <div class="fw-semibold small">{{ toast.title }}</div>
              <div class="small opacity-90">{{ toast.message }}</div>
            </div>
            <button
              type="button"
              class="btn-close btn-close-white ms-2"
              [class.btn-close-white]="toast.type !== 'warning'"
              aria-label="Cerrar notificación"
              (click)="notificationService.dismiss(toast.id)"
            ></button>
          </div>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly notificationService = inject(NotificationService);

  getContainerClass(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'bg-success text-white';
      case 'error':
        return 'bg-danger text-white';
      case 'warning':
        return 'bg-warning text-dark';
      case 'info':
        return 'bg-primary text-white';
    }
  }

  getIconClass(type: ToastType): string {
    switch (type) {
      case 'success':
        return 'bi-check-circle-fill';
      case 'error':
        return 'bi-x-octagon-fill';
      case 'warning':
        return 'bi-exclamation-triangle-fill';
      case 'info':
        return 'bi-info-circle-fill';
    }
  }
}
