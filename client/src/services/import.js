import { post } from '@/services/http';

/** Con `simular` el servidor lo comprueba todo con las mismas reglas pero no guarda nada. */
export const importCsv = ({ csv, simular = false }) => post('/export/import/csv', { csv, simular });
