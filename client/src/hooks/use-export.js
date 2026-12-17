import { useMutation, useQuery } from '@tanstack/react-query';
import { RQ_EXPORT_COUNT } from '@/constants/react-query';
import { downloadExport, fetchExportCount } from '@/services/export';

// `enabled` en falso mientras el formulario tenga errores: no tiene sentido preguntar al servidor.
export const useExportCount = (filters, enabled = true) =>
  useQuery({ queryKey: [RQ_EXPORT_COUNT, filters], queryFn: () => fetchExportCount(filters), enabled });

export const useDownloadExport = () => useMutation({ mutationFn: downloadExport });
