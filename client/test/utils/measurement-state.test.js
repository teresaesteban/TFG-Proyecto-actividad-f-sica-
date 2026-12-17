import { describe, expect, it } from 'vitest';
import { measurementState } from '@/utils/measurement-state';

describe('measurementState', () => {
  it('la medición local manda y muestra el motivo de rechazo', () => {
    expect(measurementState({ local: { estado: 'error', error: 'La fecha es futura' }, server: { lectura: 1 } })).toEqual({
      tone: 'error',
      label: 'Error al sincronizar: La fecha es futura',
    });
  });
  it('sin local, la del servidor cuenta como sincronizada', () => {
    expect(measurementState({ server: { lectura: 1 } }).tone).toBe('sincronizado');
  });
  it('sin medición distingue ausente de sin medir', () => {
    expect(measurementState({ absent: true }).label).toBe('No medido (ausente)');
    expect(measurementState({}).label).toBe('Sin medir');
  });
});
