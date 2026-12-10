import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  type: ToastType;
  title: string;
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private nextId = 1;
  private readonly toastsSignal = signal<ToastMessage[]>([]);
  readonly toasts = this.toastsSignal.asReadonly();

  show(type: ToastType, title: string, message: string, durationMs = 4500): void {
    const id = this.nextId++;
    this.toastsSignal.update((current) => [...current, { id, type, title, message }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(message: string, title = 'Operación exitosa'): void {
    this.show('success', title, message);
  }

  error(message: string, title = 'Error'): void {
    this.show('error', title, message, 6000);
  }

  warning(message: string, title = 'Atención'): void {
    this.show('warning', title, message, 5500);
  }

  info(message: string, title = 'Información'): void {
    this.show('info', title, message);
  }

  dismiss(id: number): void {
    this.toastsSignal.update((current) => current.filter((item) => item.id !== id));
  }
}
