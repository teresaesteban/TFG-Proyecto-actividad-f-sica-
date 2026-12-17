const NIF_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

/** DNI (8 cifras + letra) o NIE (X/Y/Z + 7 cifras + letra) con la letra de control correcta. */
export const isValidNif = (nif?: string | null): boolean => {
  const value = (nif ?? '').trim().toUpperCase();
  if (!/^[0-9XYZ][0-9]{7}[A-Z]$/.test(value)) return false;
  const number = Number(value.slice(0, 8).replace('X', '0').replace('Y', '1').replace('Z', '2'));
  return NIF_LETTERS[number % 23] === value[8];
};
