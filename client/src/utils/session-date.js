import { todayIso } from '@/utils/format';
import { isIsoDate } from '@/utils/validators';

/** La sesión de medida necesita una fecha real y no futura (el servidor también lo comprueba). */
export function sessionDateError(date) {
  if (!isIsoDate(date)) return 'Elige la fecha de la sesión';
  return date > todayIso() ? 'La fecha de la sesión no puede ser futura' : '';
}
