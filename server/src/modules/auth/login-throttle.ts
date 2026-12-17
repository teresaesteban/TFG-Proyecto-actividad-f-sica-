import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const WINDOW_MS = 15 * 60 * 1000;
// Por correo es estricto; por IP es holgado porque todo un colegio suele salir a internet con la misma IP.
const MAX_FAILURES_PER_EMAIL = 5;
const MAX_FAILURES_PER_IP = 30;

/**
 * Freno a la fuerza bruta: demasiados fallos en 15 min para un correo o una IP bloquean el login hasta que pase la ventana.
 * En memoria: suficiente con una sola instancia de la API; con varias habría que llevarlo a la BD o a Redis.
 */
@Injectable()
export class LoginThrottle {
  private readonly failures = new Map<string, number[]>();

  private recent(key: string, at: number): number[] {
    const list = (this.failures.get(key) ?? []).filter((t) => at - t < WINDOW_MS);
    if (list.length) this.failures.set(key, list);
    else this.failures.delete(key);
    return list;
  }

  private keys(correo: string, ip?: string): [string, number][] {
    const list: [string, number][] = [[`c:${correo.toLowerCase()}`, MAX_FAILURES_PER_EMAIL]];
    if (ip) list.push([`ip:${ip}`, MAX_FAILURES_PER_IP]);
    return list;
  }

  assertAllowed(correo: string, ip?: string) {
    const at = Date.now();
    if (this.keys(correo, ip).some(([k, max]) => this.recent(k, at).length >= max)) {
      throw new HttpException(
        { error: 'Demasiados intentos fallidos. Espera unos minutos y vuelve a probar.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  fail(correo: string, ip?: string) {
    const at = Date.now();
    for (const [k] of this.keys(correo, ip)) this.failures.set(k, [...this.recent(k, at), at]);
  }

  succeed(correo: string) {
    this.failures.delete(`c:${correo.toLowerCase()}`);
  }
}
