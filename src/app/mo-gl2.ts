/**
 * CONTEXTO WebGL2, SÓLO SI SE LO PIDE (`?gl2=1`). El Quest 3 da la profundidad en vivo únicamente como textura de la placa, y para leerla hace falta WebGL2 (FCA #262: que un mueble
 * no corte a la persona). El bosque se dibuja igual (probado con `dos.mjs`), salvo por una cosa: three r110, en WebGL2, dibuja solo los dos ojos de una pasada (OVR_multiview2) y
 * mezcla programas de una y de dos vistas. Por eso esa extensión se esconde.
 * Devuelve {} si no se pidió o no hay: three crea su contexto de siempre.
 */
export function contexto2(): any {
  if (!/[?&]gl2=1(&|$)/.test(window.location.search)) return {};
  const canvas = document.createElement("canvas"), context: any = canvas.getContext("webgl2", { alpha: true, depth: true, stencil: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "default", xrCompatible: true } as any);
  if (!context) return {};
  const da = context.getExtension.bind(context); context.getExtension = (n: string) => n == "OVR_multiview2" ? null : da(n);
  return { canvas, context };
}
