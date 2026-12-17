import { useState } from 'react';
import { hasErrors, validate } from '@/utils/validators';

/**
 * Estado de un formulario con validación por campo.
 * - Un campo muestra su error cuando se sale de él (blur) o al intentar enviar.
 * - Después, el aviso se actualiza mientras se escribe, para ver cuándo queda corregido.
 * - `setServerErrors` coloca en cada campo los errores que devuelve la API ({ errores: { campo: mensaje } }).
 */
export function useForm(initialValues, schema = {}) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const visibleErrors = (allErrors, touchedNow, submittedNow) =>
    Object.fromEntries(Object.entries(allErrors).filter(([name]) => submittedNow || touchedNow[name]));

  const setValue = (name, value) => {
    const next = { ...values, [name]: value };
    setValues(next);
    setErrors(visibleErrors(validate(next, schema), touched, submitted));
  };

  const field = (name) => ({
    name,
    value: values[name] ?? '',
    error: errors[name],
    onChange: (event) => setValue(name, event.target.value),
    onBlur: (event) => {
      // Si se sale del campo para pulsar "Enviar", no se pinta el aviso ahora: movería el botón
      // bajo el puntero y el clic se perdería. El envío valida todos los campos igualmente.
      if (event?.relatedTarget?.type === 'submit') return;
      const nextTouched = { ...touched, [name]: true };
      setTouched(nextTouched);
      setErrors(visibleErrors(validate(values, schema), nextTouched, submitted));
    },
  });

  /** Valida todo antes de enviar. Devuelve true si se puede enviar. */
  const check = () => {
    setSubmitted(true);
    const all = validate(values, schema);
    setErrors(all);
    if (hasErrors(all)) {
      // Lleva el foco al primer campo con error (accesible con teclado y lector de pantalla)
      const first = Object.keys(all)[0];
      requestAnimationFrame(() => document.querySelector(`[name="${first}"]`)?.focus());
      return false;
    }
    return true;
  };

  /** Pone los errores por campo de la API; devuelve true si había alguno. */
  const setServerErrors = (apiError) => {
    const serverErrors = apiError?.body?.errores;
    if (!serverErrors || !hasErrors(serverErrors)) return false;
    setErrors((prev) => ({ ...prev, ...serverErrors }));
    return true;
  };

  const reset = (next = initialValues) => {
    setValues(next);
    setErrors({});
    setTouched({});
    setSubmitted(false);
  };

  return { values, setValues, setValue, errors, field, check, setServerErrors, reset };
}
