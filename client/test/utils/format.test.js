import { describe, expect, it } from 'vitest';
import { parseDecimal, plural, toggleValue } from '@/utils/format';
import { measurementWarning } from '@/utils/measurement-warning';

const activity = { ValorMin: 0, ValorMax: 100, AlertaMin: 5, AlertaMax: 80 };

describe('measurementWarning', () => {
  it('no avisa con valores normales o vacíos', () => {
    expect(measurementWarning(activity, 40)).toBeNull();
    expect(measurementWarning(activity, Number.NaN)).toBeNull();
  });

  it('avisa de valores inusuales y fuera de rango', () => {
    expect(measurementWarning(activity, 90)).toMatch(/inusual/);
    expect(measurementWarning(activity, 101)).toMatch(/Fuera de rango/);
    expect(measurementWarning(activity, -1)).toMatch(/Fuera de rango/);
  });
});

describe('format', () => {
  it('acepta coma decimal', () => {
    expect(parseDecimal('12,5')).toBe(12.5);
    expect(parseDecimal('')).toBeNaN();
    expect(parseDecimal('  ')).toBeNaN();
  });

  it('alterna valores en una lista sin mutarla', () => {
    const list = ['a'];
    expect(toggleValue(list, 'b')).toEqual(['a', 'b']);
    expect(toggleValue(list, 'a')).toEqual([]);
    expect(list).toEqual(['a']);
  });

  it('pluraliza', () => {
    expect(plural(1, 'pendiente', 'pendientes')).toBe('pendiente');
    expect(plural(0, 'pendiente', 'pendientes')).toBe('pendientes');
  });
});
