const read = (name: string, fallback = ''): string => process.env[name] ?? fallback;

export const EXEC_ENVIRONMENT = {
  get LOCAL() {
    return read('EXEC_ENVIRONMENT', 'LOCAL') === 'LOCAL';
  },
  get PROD() {
    return read('EXEC_ENVIRONMENT') === 'PROD';
  },
};

export const PORT = (): number => Number(read('PORT', '3000'));
export const CORS_ORIGINS = (): string[] =>
  read('CORS_ORIGINS', 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
export const PROJECT_VERSION = '0.2.0';
/** Saltos de proxy de confianza (nginx = 1) para que req.ip sea la IP real del cliente. 0 = sin proxy. */
export const TRUST_PROXY = (): number => Number(read('TRUST_PROXY', '0'));

/**
 * Modo demostración: la pantalla de acceso lista los perfiles sintéticos y su contraseña común.
 * Activo por defecto fuera de PROD; en PROD solo si ARAFIT_DEMO_MODE=true (p. ej. para enseñar el prototipo al tribunal).
 */
export const DEMO_MODE = (): boolean => {
  const value = read('ARAFIT_DEMO_MODE');
  return value ? value === 'true' : !EXEC_ENVIRONMENT.PROD;
};

/** Contraseña de los usuarios sintéticos del seed. En PROD es obligatoria si hay que cargar datos de demo. */
export const DEMO_PASSWORD_DEV = 'arafit-demo';

// En PROD los secretos son obligatorios; en el resto hay valores de desarrollo.
export function secret(name: 'ARAFIT_TOKEN_SECRET' | 'ARAFIT_ID_KEY' | 'ARAFIT_DEMO_PASSWORD', devValue: string): string {
  const value = process.env[name];
  if (value) return value;
  if (EXEC_ENVIRONMENT.PROD) throw new Error(`Falta la variable de entorno obligatoria ${name}`);
  return devValue;
}

/** Dirección pública de la web, para los enlaces de los correos (p. ej. https://arafit.duckdns.org). */
/** Carpeta con la web compilada (client/dist). Si se indica, la API también sirve la web (demo en un solo proceso, sin proxy). */
export const CLIENT_DIR = (): string => read('ARAFIT_CLIENT_DIR');

export const APP_URL = (): string => read('APP_URL', 'http://localhost:5173').replace(/\/+$/, '');

/** SMTP para enviar correos. Con Gmail: host smtp.gmail.com, puerto 465 y una "contraseña de aplicación". */
export const MAIL_CONFIG = () => ({
  host: read('SMTP_HOST'),
  port: Number(read('SMTP_PORT', '465')),
  user: read('SMTP_USER'),
  pass: read('SMTP_PASS'),
  from: read('MAIL_FROM') || `ARAFIT <${read('SMTP_USER') || 'no-reply@arafit.local'}>`,
});
