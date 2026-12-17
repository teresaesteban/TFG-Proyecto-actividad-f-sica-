import { useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { Card } from '@/components/ui/card/card';
import { CheckboxGroup } from '@/components/ui/checkbox-group/checkbox-group';
import { HelpText } from '@/components/ui/help-text/help-text';
import { QueryState } from '@/components/ui/query-state/query-state';
import { SelectField } from '@/components/ui/select-field/select-field';
import { TextField } from '@/components/ui/text-field/text-field';
import { Toolbar } from '@/components/ui/toolbar/toolbar';
import { useActivities } from '@/hooks/use-activities';
import { useCenters } from '@/hooks/use-centers';
import { useDownloadExport, useExportCount } from '@/hooks/use-export';

const FORMATS = {
  csv: { label: 'CSV estándar (R, SPSS, Python)', button: 'CSV', hint: 'Columnas separadas por coma y punto decimal.' },
  excel: {
    label: 'CSV para Excel',
    button: 'CSV para Excel',
    hint: 'Se abre con doble clic en Excel en español: columnas separadas por punto y coma y coma decimal.',
  },
  json: { label: 'JSON', button: 'JSON', hint: 'Lista de registros para programas o scripts.' },
};

/** Curso con el formato 2026-2027 (años seguidos) o vacío para todos. */
function courseError(curso) {
  const text = curso.trim();
  if (!text) return '';
  const match = /^(\d{4})-(\d{4})$/.exec(text);
  return match && Number(match[2]) === Number(match[1]) + 1 ? '' : 'Escribe el curso como 2026-2027';
}

export default function ExportPage() {
  const centersQuery = useCenters();
  const activitiesQuery = useActivities();
  const [formato, setFormato] = useState('csv');
  const [curso, setCurso] = useState('2026-2027');
  const [centros, setCentros] = useState([]);
  const [pruebas, setPruebas] = useState([]);

  const filters = useMemo(() => ({ formato, curso, centros, pruebas }), [formato, curso, centros, pruebas]);
  const cursoError = courseError(curso);
  const countFilters = useMemo(() => ({ curso, centros, pruebas }), [curso, centros, pruebas]);
  const count = useExportCount(countFilters, !cursoError);
  const download = useDownloadExport();

  const centerOptions = (centersQuery.data ?? []).map((center) => ({ value: String(center.IdC), label: center.Nombre }));
  const testOptions = (activitiesQuery.data ?? []).filter((a) => !a.Derivada).map((a) => ({ value: a.Clave, label: a.Nombre }));
  const rows = count.data?.filas ?? null;

  return (
    <Card
      title="Exportar datos pseudonimizados"
      description="Incluye IdI, sexo, edad exacta, código de centro, prueba, valor, puntuación Z, percentil y versión de la referencia. Nunca incluye NIF ni nombre."
    >
      <Toolbar>
        <SelectField label="Formato" value={formato} onChange={(event) => setFormato(event.target.value)}>
          {Object.entries(FORMATS).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Curso escolar"
          placeholder="p. ej. 2026-2027 (vacío: todos)"
          value={curso}
          error={cursoError}
          onChange={(event) => setCurso(event.target.value)}
        />
      </Toolbar>
      <QueryState query={centersQuery}>
        <CheckboxGroup legend="Centros (todos si no marcas ninguno)" options={centerOptions} selected={centros} onChange={setCentros} />
      </QueryState>
      <QueryState query={activitiesQuery}>
        <CheckboxGroup legend="Pruebas (todas si no marcas ninguna)" options={testOptions} selected={pruebas} onChange={setPruebas} />
      </QueryState>
      <p role="status">
        <strong>{rows ?? '—'}</strong> registros se exportarán.
      </p>
      {rows === 0 && !cursoError && <HelpText>No hay registros con estos filtros: prueba con otro curso, centro o prueba.</HelpText>}
      {count.isError && !cursoError && <HelpText>No se ha podido calcular el número de registros: {count.error.message}</HelpText>}
      {download.isError && <Alert variant="error">{download.error.message}</Alert>}
      <div>
        <Button onClick={() => download.mutate(filters)} disabled={!rows || !!cursoError || download.isPending}>
          {download.isPending ? 'Preparando…' : `Descargar ${FORMATS[formato].button}`}
        </Button>
        <HelpText>{FORMATS[formato].hint}</HelpText>
      </div>
    </Card>
  );
}
