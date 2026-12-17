import Dexie from 'dexie';

// Almacén local de la PWA (RNF-01). Los datos de mediciones y la caché de escolares se guardan
// cifrados con AES-GCM (Web Crypto); la clave es no extraíble y vive solo en este dispositivo.
export const db = new Dexie('arafit');
db.version(1).stores({
  meta: 'clave',
  cache: 'clave',
  mediciones: 'idCliente, estado, [idI+idA+fecha]',
  ausentes: 'clave',
});

async function getKey() {
  const stored = await db.meta.get('clave');
  if (stored) return stored.valor;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await db.meta.put({ clave: 'clave', valor: key });
  return key;
}

const toBase64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function encrypt(value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(JSON.stringify(value)));
  return `${toBase64(iv)}.${toBase64(encrypted)}`;
}

export async function decrypt(text) {
  const [iv, encrypted] = text.split('.');
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, await getKey(), fromBase64(encrypted));
  return JSON.parse(new TextDecoder().decode(decrypted));
}

export async function saveCache(key, value) {
  await db.cache.put({ clave: key, datos: await encrypt(value) });
}

export async function readCache(key) {
  const row = await db.cache.get(key);
  return row ? decrypt(row.datos) : null;
}

export async function saveMeasurement({ idCliente, idI, idA, fecha, lectura, observacion, idR }) {
  const previous = await db.mediciones.get(idCliente);
  await db.mediciones.put({
    idCliente,
    idI,
    idA,
    fecha,
    estado: 'pendiente',
    idR: idR ?? previous?.idR ?? null,
    datos: await encrypt({ lectura, observacion: observacion ?? null }),
  });
}

export async function readMeasurement(row) {
  return { ...row, ...(await decrypt(row.datos)) };
}

export const countPending = () => db.mediciones.where('estado').equals('pendiente').count();

const absenceKey = (idI, idA, fecha) => `${idI}|${idA}|${fecha}`;

export const isAbsent = async (idI, idA, fecha) => !!(await db.ausentes.get(absenceKey(idI, idA, fecha)));
export const markAbsent = (idI, idA, fecha) => db.ausentes.put({ clave: absenceKey(idI, idA, fecha) });
export const unmarkAbsent = (idI, idA, fecha) => db.ausentes.delete(absenceKey(idI, idA, fecha));
// Búsqueda por el índice compuesto (la clave primaria es idCliente).
export const getMeasurement = (idI, idA, fecha) => db.mediciones.where('[idI+idA+fecha]').equals([idI, idA, fecha]).first();
