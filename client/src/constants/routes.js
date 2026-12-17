import { PROFILES } from '@/constants/profiles';

export const ROUTES = {
  CAPTURE: '/captura',
  SHEET: '/ficha',
  REPORT: '/informe',
  STUDENTS: '/escolares',
  ADMIN: '/admin',
  CLASSROOM: '/aula',
  EXPORT: '/exportar',
  TERRITORIAL: '/territorial',
};

const link = (to, label, icon, shortLabel = label) => ({ to, label, shortLabel, icon });

const NAV = {
  ADMIN: link(ROUTES.ADMIN, 'Administración', 'admin', 'Admin'),
  EXPORT: link(ROUTES.EXPORT, 'Exportar datos', 'export', 'Exportar'),
  TERRITORIAL: link(ROUTES.TERRITORIAL, 'Panel territorial', 'territorial', 'Territorio'),
  STUDENTS: link(ROUTES.STUDENTS, 'Escolares y docentes', 'students', 'Escolares'),
  REPORT: link(ROUTES.REPORT, 'Informes', 'report'),
  MY_REPORT: link(ROUTES.REPORT, 'Mi informe', 'report'),
  CLASSROOM: link(ROUTES.CLASSROOM, 'Informe de aula', 'classroom', 'Aula'),
  CAPTURE: link(ROUTES.CAPTURE, 'Captura por grupo', 'capture', 'Captura'),
  SHEET: link(ROUTES.SHEET, 'Ficha individual', 'sheet', 'Ficha'),
};

export const NAV_BY_PROFILE = {
  [PROFILES.ADMIN]: [NAV.ADMIN],
  [PROFILES.RESEARCH]: [NAV.EXPORT],
  [PROFILES.EDUCATION_ADMIN]: [NAV.TERRITORIAL],
  [PROFILES.DIRECTION]: [NAV.STUDENTS, NAV.REPORT, NAV.CLASSROOM],
  [PROFILES.TEACHER]: [NAV.CAPTURE, NAV.SHEET, NAV.REPORT, NAV.CLASSROOM],
  [PROFILES.FAMILY]: [NAV.MY_REPORT],
};

export const HOME_BY_PROFILE = {
  [PROFILES.ADMIN]: ROUTES.ADMIN,
  [PROFILES.RESEARCH]: ROUTES.EXPORT,
  [PROFILES.EDUCATION_ADMIN]: ROUTES.TERRITORIAL,
  [PROFILES.DIRECTION]: ROUTES.STUDENTS,
  [PROFILES.TEACHER]: ROUTES.CAPTURE,
  [PROFILES.FAMILY]: ROUTES.REPORT,
};

/** Pantallas accesibles sin sesión. */
export const PUBLIC_ROUTES = {
  LOGIN: '/',
  FORGOT: '/recuperar',
  RESET: '/restablecer',
  REGISTER: '/registro',
};
