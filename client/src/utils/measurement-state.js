import { MEASUREMENT_STATE_LABELS, MEASUREMENT_STATES } from '@/constants/measurements';

/** Estado visible de una medición: la local (en cola o con error) manda sobre la del servidor. */
export function measurementState({ local, server, absent }) {
  if (local) {
    const label = MEASUREMENT_STATE_LABELS[local.estado];
    // Si el servidor la rechazó, se muestra el motivo para poder corregirla (p. ej. "La fecha es futura").
    return { tone: local.estado, label: local.error ? `${label}: ${local.error}` : label };
  }
  if (server) return { tone: MEASUREMENT_STATES.SYNCED, label: MEASUREMENT_STATE_LABELS[MEASUREMENT_STATES.SYNCED] };
  return { tone: 'none', label: absent ? 'No medido (ausente)' : 'Sin medir' };
}
