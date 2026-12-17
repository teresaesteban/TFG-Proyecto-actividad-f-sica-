import { useState } from 'react';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { HelpText } from '@/components/ui/help-text/help-text';
import { useImportCsv } from '@/hooks/use-import';
import { saveBlob } from '@/utils/download';

const MAX_BYTES = 5 * 1024 * 1024;
const TEMPLATE = 'idI;prueba;valor;fecha;observacion\r\n12;salto;123,5;2026-10-05;\r\n12;talla;142;2026-10-05;medido descalzo\r\n';

/** Comprueba lo que se puede saber sin el servidor: tipo, tamaño y que no esté vacío. */
function fileError(file) {
  if (!/\.(csv|txt)$/i.test(file.name)) return 'El fichero debe ser .csv (en Excel: Guardar como → CSV UTF-8)';
  if (file.size === 0) return 'El fichero está vacío';
  if (file.size > MAX_BYTES) return 'El fichero es demasiado grande (máximo 5 MB, unas 5000 filas)';
  return '';
}

export function ImportTab() {
  const [file, setFile] = useState(null);
  const [csv, setCsv] = useState('');
  const [check, setCheck] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const importMut = useImportCsv();

  const reset = () => {
    setCheck(null);
    setDone(null);
    setError('');
  };

  // Al elegir el fichero se comprueba entero en el servidor (simulación): así se ven los errores antes de guardar.
  const handleFile = async (event) => {
    reset();
    const chosen = event.target.files[0];
    setFile(chosen ?? null);
    setCsv('');
    if (!chosen) return;
    const problem = fileError(chosen);
    if (problem) {
      setError(problem);
      return;
    }
    const text = await chosen.text();
    setCsv(text);
    try {
      setCheck(await importMut.mutateAsync({ csv: text, simular: true }));
    } catch (e) {
      setError(e.message);
    }
  };

  const handleImport = async () => {
    try {
      setDone(await importMut.mutateAsync({ csv }));
      setCheck(null);
      setCsv('');
    } catch (e) {
      setError(e.message);
    }
  };

  const result = done ?? check;
  return (
    <>
      <HelpText>
        Sube un fichero CSV con las columnas <strong>idI, prueba, valor, fecha</strong> (y opcionalmente <em>observacion</em>), en cualquier
        orden. Vale el CSV de Excel (separado por «;» y con coma decimal). La prueba es su clave del catálogo (p. ej. <code>salto</code>) y
        la fecha va en formato AAAA-MM-DD.{' '}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => saveBlob(new Blob([`﻿${TEMPLATE}`], { type: 'text/csv' }), 'plantilla-importacion.csv')}
        >
          Descargar plantilla
        </Button>
      </HelpText>
      <div>
        <label>
          Fichero CSV <input type="file" accept=".csv,.txt,text/csv" onChange={handleFile} aria-describedby="import-status" />
        </label>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      {importMut.isPending && <p role="status">{csv && !check ? 'Comprobando el fichero…' : 'Importando…'}</p>}
      {result && (
        <div id="import-status" aria-live="polite">
          {done ? (
            <Alert variant={done.importados ? 'success' : 'warning'}>
              Importadas {done.importados} mediciones de «{file?.name}».{' '}
              {done.rechazados.length ? `${done.rechazados.length} filas no se importaron.` : ''}
            </Alert>
          ) : (
            <p>
              <strong>{check.importados}</strong> filas correctas y <strong>{check.rechazados.length}</strong> con errores.
              {check.fueraDeRango > 0 && ` ${check.fueraDeRango} valores están fuera de rango: se importarán marcados para revisarlos.`}
            </p>
          )}
          {result.rechazados.length > 0 && (
            <details open={!done && result.rechazados.length <= 20}>
              <summary>{result.rechazados.length} filas con errores (no se importan)</summary>
              <ul>
                {result.rechazados.slice(0, 500).map((r) => (
                  <li key={r.linea}>
                    Línea {r.linea}: {r.error}
                  </li>
                ))}
              </ul>
              {result.rechazados.length > 500 && <p>… y {result.rechazados.length - 500} más.</p>}
            </details>
          )}
        </div>
      )}
      {check && (
        <div>
          <Button onClick={handleImport} disabled={!check.importados || importMut.isPending}>
            {check.importados ? `Importar ${check.importados} filas correctas` : 'No hay filas correctas que importar'}
          </Button>
        </div>
      )}
    </>
  );
}
