/**
 * ¿Esta obra está EN LA RAMA del bosque (bosque3d) y no abierta? Ahí vive en un iframe con `&salida=bosque` al que el bosque le pone `aria-hidden`
 * mientras está cerrada. En la rama nadie eligió verla: no se pide cámara ni micrófono, ni suena nada (FCA 22-dic-2026). Fuera del bosque: false.
 */
export function moEnRama(): boolean {
  if (!/[?&]salida=bosque/.test(window.location.search)) return false;
  try { const f = window.frameElement; return !!f && f.hasAttribute("aria-hidden"); } catch (e) { return false; }
}
