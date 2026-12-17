import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { MEASUREMENT_STATES } from '@/constants/measurements';
import { RQ_CONFLICTS, RQ_LOCAL_CAPTURE, RQ_PENDING_COUNT, RQ_SERVER_RECORDS } from '@/constants/react-query';
import { useOnline } from '@/hooks/use-online';
import { getMeasurement, isAbsent, markAbsent, readMeasurement, saveMeasurement, unmarkAbsent } from '@/services/offline/local-db';
import { syncPending } from '@/services/offline/sync';
import { fetchConflicts, fetchRecords, validateRecord } from '@/services/records';
import { parseDecimal } from '@/utils/format';
import { resolveSave, SAVE_ACTIONS } from '@/utils/resolve-save';

// Mediciones del servidor de un grupo, una prueba y una fecha, indexadas por escolar. La captura por
// grupo y la ficha individual comparten esta caché (idA siempre como texto para que la clave coincida).
const serverRecordsOptions = (idGr, idA, fecha) => ({
  queryKey: [RQ_SERVER_RECORDS, String(idGr), String(idA), fecha],
  queryFn: async () => Object.fromEntries((await fetchRecords({ idGr, idA, fecha })).map((r) => [r.idI, r])),
});

// Antes de guardar hay que conocer lo que ya hay en el servidor: si se teclea antes de que llegue,
// se crearía un duplicado en conflicto en lugar de corregir la medición propia.
async function serverRecordBeforeSave(queryClient, { idGr, idA, fecha, idI }) {
  if (!navigator.onLine) return queryClient.getQueryData(serverRecordsOptions(idGr, idA, fecha).queryKey)?.[idI];
  try {
    return (await queryClient.ensureQueryData(serverRecordsOptions(idGr, idA, fecha)))[idI];
  } catch {
    return undefined;
  }
}

// Los guardados van de uno en uno: si dos llegan a la vez (salir del campo y pulsar "Guardar"),
// el segundo ve el primero y no crea una medición duplicada.
let saveQueue = Promise.resolve();
const storeValue = (queryClient, item) => {
  const run = saveQueue.then(() => storeValueNow(queryClient, item));
  saveQueue = run.catch(() => {});
  return run;
};

/** Guarda un valor en el dispositivo (cifrado) para después sincronizarlo. Devuelve { saved } o { message }. */
async function storeValueNow(queryClient, { idGr, idI, idA, fecha, text }) {
  const value = parseDecimal(text);
  if (!Number.isFinite(value)) return { message: 'Introduce un número válido' };
  const server = await serverRecordBeforeSave(queryClient, { idGr, idA, fecha, idI });
  const stored = await getMeasurement(idI, idA, fecha);
  const local = stored ? await readMeasurement(stored) : undefined;
  const decision = resolveSave({ local, server, value, online: navigator.onLine });
  if (decision.action === SAVE_ACTIONS.REJECT) return { message: decision.message };
  if (decision.action === SAVE_ACTIONS.SKIP) return {};
  await saveMeasurement({ idCliente: decision.idCliente ?? crypto.randomUUID(), idI, idA, fecha, lectura: value, idR: decision.idR });
  await unmarkAbsent(idI, idA, fecha);
  return { saved: true };
}

async function toggleAbsence(idI, idA, fecha) {
  if (await isAbsent(idI, idA, fecha)) await unmarkAbsent(idI, idA, fecha);
  else await markAbsent(idI, idA, fecha);
}

/** Una medición local ya sincronizada no tapa la del servidor, que es la vigente. */
const pendingOrUnknown = (local, server) =>
  Object.fromEntries(Object.entries(local).filter(([key, m]) => !(m.estado === MEASUREMENT_STATES.SYNCED && server[key])));

function useSaveActions() {
  const queryClient = useQueryClient();
  const refreshLocal = () =>
    Promise.all([RQ_LOCAL_CAPTURE, RQ_PENDING_COUNT, RQ_CONFLICTS].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

  const save = useMutation({
    mutationFn: (item) => storeValue(queryClient, item),
    onSuccess: async (result) => {
      if (!result.saved) return;
      await refreshLocal();
      syncPending();
    },
  });
  const absent = useMutation({ mutationFn: ({ idI, idA, fecha }) => toggleAbsence(idI, idA, fecha), onSuccess: refreshLocal });

  return {
    save: (item) => save.mutateAsync(item).catch((error) => ({ message: error.message })),
    toggleAbsent: absent.mutate,
  };
}

// Estado de la sesión de captura por grupo: una prueba para todos los escolares del grupo.
export function useCaptureSession({ students, idGr, idA, fecha }) {
  const online = useOnline();
  const actions = useSaveActions();
  const ready = !!idGr && !!idA && students.length > 0;

  const localQuery = useQuery({
    queryKey: [RQ_LOCAL_CAPTURE, 'grupo', idGr, idA, fecha, students.map((s) => s.idI).join(',')],
    queryFn: async () => {
      const measurements = {};
      const absent = {};
      for (const student of students) {
        const row = await getMeasurement(student.idI, Number(idA), fecha);
        if (row) measurements[student.idI] = await readMeasurement(row);
        if (await isAbsent(student.idI, Number(idA), fecha)) absent[student.idI] = true;
      }
      return { measurements, absent };
    },
    enabled: ready,
    staleTime: 0,
  });
  const serverQuery = useQuery({ ...serverRecordsOptions(idGr, idA, fecha), enabled: ready && online, staleTime: 0 });

  const server = serverQuery.data ?? {};
  return {
    measurements: pendingOrUnknown(localQuery.data?.measurements ?? {}, server),
    server,
    absent: localQuery.data?.absent ?? {},
    saveValue: (student, text) => actions.save({ idGr, idI: student.idI, idA: Number(idA), fecha, text }),
    toggleAbsent: (student) => actions.toggleAbsent({ idI: student.idI, idA: Number(idA), fecha }),
  };
}

// Ficha individual: todas las pruebas de un escolar en una fecha. Los mapas van indexados por IdA.
export function useStudentSheet({ idI, idGr, activities, fecha }) {
  const online = useOnline();
  const actions = useSaveActions();
  const ready = !!idI && !!idGr && activities.length > 0;

  const localQuery = useQuery({
    queryKey: [RQ_LOCAL_CAPTURE, 'ficha', idI, fecha, activities.map((a) => a.IdA).join(',')],
    queryFn: async () => {
      const measurements = {};
      const absent = {};
      for (const { IdA } of activities) {
        const row = await getMeasurement(idI, IdA, fecha);
        if (row) measurements[IdA] = await readMeasurement(row);
        if (await isAbsent(idI, IdA, fecha)) absent[IdA] = true;
      }
      return { measurements, absent };
    },
    enabled: ready,
    staleTime: 0,
  });
  const serverQueries = useQueries({
    queries: activities.map((a) => ({ ...serverRecordsOptions(idGr, a.IdA, fecha), enabled: ready && online, staleTime: 0 })),
  });

  const server = {};
  activities.forEach((a, index) => {
    const record = serverQueries[index]?.data?.[idI];
    if (record) server[a.IdA] = record;
  });
  return {
    measurements: pendingOrUnknown(localQuery.data?.measurements ?? {}, server),
    server,
    absent: localQuery.data?.absent ?? {},
    loading: localQuery.isLoading || serverQueries.some((q) => q.isLoading),
    saveValue: (activity, text) => actions.save({ idGr, idI, idA: activity.IdA, fecha, text }),
    toggleAbsent: (activity) => actions.toggleAbsent({ idI, idA: activity.IdA, fecha }),
  };
}

export function useConflicts() {
  const online = useOnline();
  return useQuery({ queryKey: [RQ_CONFLICTS], queryFn: fetchConflicts, enabled: online, staleTime: 0 });
}

export function useValidateRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: validateRecord,
    onSuccess: () => Promise.all([RQ_CONFLICTS, RQ_SERVER_RECORDS].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}
