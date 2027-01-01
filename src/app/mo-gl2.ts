/**
 * CONTEXTO WebGL2, SÓLO SI SE LO PIDE (`?gl2=1`, o «Personas» en la nave, que queda guardado en ese navegador y vale desde la próxima vez que se abre; `?gl2=0` lo apaga siempre). El Quest 3 da la profundidad en vivo únicamente como textura de la placa, y para leerla hace falta WebGL2 (FCA #262: que un mueble
 * no corte a la persona). El bosque se dibuja igual (probado con `dos.mjs`), salvo por una cosa: three r110, en WebGL2, dibuja solo los dos ojos de una pasada (OVR_multiview2) y
 * mezcla programas de una y de dos vistas. Por eso esa extensión se esconde.
 * LOS DOS OJOS JUNTOS (`?dos_ojos=1`, o el botón «Ojos juntos» del casco; `?dos_ojos=0` lo apaga siempre): cada cosa se manda a la placa una vez y no una por ojo. Ahí la extensión queda a la vista y
 * mo-salida-vr.ts se ocupa de los programas. Con «Personas» prendido no va: la distancia en vivo se lee de a un ojo.
 * Devuelve {} si no se pidió o no hay: three crea su contexto de siempre.
 */
const CLAVE = "moPersonas", dice = () => { const m = /[?&]gl2=([01])(&|$)/.exec(window.location.search); return m ? m[1] : ""; };
/** ¿la persona pidió ver a la gente del cuarto? */
export function pidePersonas(): boolean { const d = dice(); if (d) return d == "1"; try { return localStorage.getItem(CLAVE) === "1"; } catch (e) { return false; } }
export function guardarPersonas(si: boolean): boolean { try { localStorage.setItem(CLAVE, si ? "1" : "0"); return true; } catch (e) { return false; } }
const CLAVE2 = "moDosOjos", dice2 = () => { const m = /[?&]dos_ojos=([01])(&|$)/.exec(window.location.search); return m ? m[1] : ""; };
/** ¿se pidió dibujar los dos ojos de una pasada? */
export function pideDosOjos(): boolean { if (pidePersonas()) return false; const d = dice2(); if (d) return d == "1"; try { return localStorage.getItem(CLAVE2) === "1"; } catch (e) { return false; } }
export function guardarDosOjos(si: boolean): boolean { try { localStorage.setItem(CLAVE2, si ? "1" : "0"); return true; } catch (e) { return false; } }
let podria: boolean = null;
/** ¿esta placa podría? Se pregunta una sola vez, con un lienzo que se suelta enseguida */
export function puedeDosOjos(): boolean {
  if (podria === null) { podria = false; try { const g: any = dice2() != "0" && document.createElement("canvas").getContext("webgl2"); if (g) { podria = !!g.getExtension("OVR_multiview2"); const x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } } catch (e) { /* no */ } } return podria;
}
/** ¿este navegador podría? */
export const puedePersonas = () => dice() != "0" && !!(window as any).XRWebGLBinding && !!(window as any).WebGL2RenderingContext;
export function contexto2(): any {
  if (!/[?&]salida=vr(&|$)/.test(window.location.search) || !(pidePersonas() || pideDosOjos())) return {};   // las obras que se abren adentro del bosque siguen como siempre
  const canvas = document.createElement("canvas"), context: any = canvas.getContext("webgl2", { alpha: true, depth: true, stencil: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "default", xrCompatible: true } as any);
  if (!context) return {};
  if (pideDosOjos()) return { canvas, context };
  const da = context.getExtension.bind(context); context.getExtension = (n: string) => n == "OVR_multiview2" ? null : da(n);
  return { canvas, context };
}
