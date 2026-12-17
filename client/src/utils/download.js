export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Se libera la memoria del fichero cuando el navegador ya ha empezado la descarga.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
