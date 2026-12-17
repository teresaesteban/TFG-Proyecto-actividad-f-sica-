import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { PENDING_REFRESH_MS } from '@/constants/app';
import { RQ_CONFLICTS, RQ_LOCAL_CAPTURE, RQ_PENDING_COUNT, RQ_SERVER_RECORDS, RQ_STUDENT_REPORT } from '@/constants/react-query';
import { countPending } from '@/services/offline/local-db';
import { onSyncChange, startAutoSync, syncPending } from '@/services/offline/sync';

// Cola de sincronización: nº de mediciones pendientes y disparo manual. Cada ciclo de sync
// invalida los datos locales de captura y el contador.
export function useSyncQueue() {
  const queryClient = useQueryClient();
  const { data: pending = 0 } = useQuery({
    queryKey: [RQ_PENDING_COUNT],
    queryFn: countPending,
    refetchInterval: PENDING_REFRESH_MS,
    staleTime: 0,
  });

  useEffect(
    () =>
      onSyncChange(() => {
        queryClient.invalidateQueries({ queryKey: [RQ_PENDING_COUNT] });
        // El informe también: la ficha individual lo enseña justo después de guardar.
        for (const key of [RQ_LOCAL_CAPTURE, RQ_SERVER_RECORDS, RQ_CONFLICTS, RQ_STUDENT_REPORT])
          queryClient.invalidateQueries({ queryKey: [key] });
      }),
    [queryClient],
  );

  return { pending, sync: syncPending };
}

export function useAutoSync(enabled) {
  useEffect(() => (enabled ? startAutoSync() : undefined), [enabled]);
}
