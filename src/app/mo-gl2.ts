/**
 * CONTEXTO WebGL2, SÓLO SI SE LO PIDE (`?gl2=1`, o «Personas» en la nave, que queda guardado en ese navegador y vale desde la próxima vez que se abre; `?gl2=0` lo apaga siempre). El Quest 3 da la profundidad en vivo únicamente como textura de la placa, y para leerla hace falta WebGL2 (FCA #262: que un mueble
 * no corte a la persona). El bosque se dibuja igual (probado con `dos.mjs`), salvo por una cosa: three r110, en WebGL2, dibuja solo los dos ojos de una pasada (OVR_multiview2) y
 * mezcla programas de una y de dos vistas. Por eso esa extensión se esconde.
 * Devuelve {} si no se pidió o no hay: three crea su contexto de siempre.
 */
const CLAVE = "moPersonas", dice = () => { const m = /[?&]gl2=([01])(&|$)/.exec(window.location.search); return m ? m[1] : ""; };
/** ¿la persona pidió ver a la gente del cuarto? */
export function pidePersonas(): boolean { const d = dice(); if (d) return d == "1"; try { return localStorage.getItem(CLAVE) === "1"; } catch (e) { return false; } }
export function guardarPersonas(si: boolean): boolean { try { localStorage.setItem(CLAVE, si ? "1" : "0"); return true; } catch (e) { return false; } }
/** ¿este navegador podría? */
export const puedePersonas = () => dice() != "0" && !!(window as any).XRWebGLBinding && !!(window as any).WebGL2RenderingContext;
export function contexto2(): any {
  if (!/[?&]salida=vr(&|$)/.test(window.location.search) || !pidePersonas()) return {};   // las obras que se abren adentro del bosque siguen como siempre
  const canvas = document.createElement("canvas"), context: any = canvas.getContext("webgl2", { alpha: true, depth: true, stencil: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "default", xrCompatible: true } as any);
  if (!context) return {};
  const da = context.getExtension.bind(context); context.getExtension = (n: string) => n == "OVR_multiview2" ? null : da(n);
  return { canvas, context };
}
