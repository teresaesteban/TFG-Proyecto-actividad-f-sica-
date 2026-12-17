import { api, apiBlob } from '@/services/http';
import { saveBlob } from '@/utils/download';

const FILE_NAMES = { csv: 'arafit-export.csv', excel: 'arafit-export-excel.csv', json: 'arafit-export.json' };

const exportPath = ({ formato = 'csv', curso, centros, pruebas }, extra = {}) =>
  `/export?${new URLSearchParams({ formato, curso: curso.trim(), centros: centros.join(','), pruebas: pruebas.join(','), ...extra })}`;

/** Número de registros que saldrían con estos filtros (no depende del formato). */
export const fetchExportCount = ({ curso, centros, pruebas }) => api(exportPath({ curso, centros, pruebas }, { contar: '1' }));

export async function downloadExport(filters) {
  saveBlob(await apiBlob(exportPath(filters)), FILE_NAMES[filters.formato] ?? FILE_NAMES.csv);
}
