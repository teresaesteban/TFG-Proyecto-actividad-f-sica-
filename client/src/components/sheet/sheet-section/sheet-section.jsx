import './sheet-section.scss';

// Bloque numerado de la ficha ("1. Información personal", "2. Puntuaciones de las pruebas"…),
// con el mismo aspecto que el formulario de FitBack: título y un panel con filas etiqueta | valor.
export function SheetSection({ number, title, children }) {
  const id = `ficha-seccion-${number}`;
  return (
    <section className="sheet-section" aria-labelledby={id}>
      <h2 id={id} className="sheet-section__title">
        {number}. {title}
      </h2>
      <div className="sheet-section__panel">{children}</div>
    </section>
  );
}

/** Fila del panel: etiqueta (y subtítulo) a la izquierda, el control a la derecha. */
export function SheetRow({ label, htmlFor, sub, children, footer }) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div className="sheet-section__row">
      <div className="sheet-section__label">
        <Label htmlFor={htmlFor} className="sheet-section__name">
          {label}
        </Label>
        {sub && <span className="sheet-section__sub">{sub}</span>}
      </div>
      <div className="sheet-section__control">{children}</div>
      {footer && <div className="sheet-section__footer">{footer}</div>}
    </div>
  );
}
