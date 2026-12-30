/**
 * UN MOLDEO EN ESPERA (FCA, 30-dic-2026: al abrir una pieza con el casco, más de un segundo quieto). Abrir una pieza era leer el programa entero en ese momento. Acá se lo deja leído de antemano, en un marco que no arranca hasta que se le dice qué obra es (main.ts, `espera=1`).
 * Se piden CUANTOS mientras la persona todavía no entró, de a uno. Leer el programa también traba, así que con el casco puesto se repone recién cuando no queda ninguno, al cerrar una pieza. Si no está listo, o la obra vive en otra página, quien lo pide sigue como siempre: `tomar` devuelve null.
 */
const CUANTOS = 3;
export class Espera {
  private H: { d: HTMLElement, f: HTMLIFrameElement }[] = [];
  /** arma marcos con el mismo programa que esta página, uno después del otro, hasta tener `n` */
  pedir(n = CUANTOS) {
    if (this.H.length >= n || this.H.some((h) => !this.listo(h))) return; const d = document.createElement("div"), f = document.createElement("iframe"), q = new URLSearchParams(window.location.search), b = q.get("b"), v = q.get("v"), h = { d, f }; d.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden"; f.tabIndex = -1; f.setAttribute("aria-hidden", "true");
    f.onload = () => { f.onload = null; if (this.listo(h)) setTimeout(() => this.pedir(n), 200); else this.sacar(h); }; f.src = window.location.pathname + "?salida=bosque&role=player&espera=1" + (b ? "&b=" + encodeURIComponent(b) : "") + (v ? "&v=" + encodeURIComponent(v) : ""); d.appendChild(f); document.body.appendChild(d); this.H.push(h);
  }
  private listo(h: any): boolean { try { return !!h.f.contentWindow.moArrancar; } catch (e) { return false; } }
  private sacar(h: any) { h.d.remove(); this.H = this.H.filter((x) => x != h); }
  /** cuántos hay listos */ get lista(): number { return this.H.filter((h) => this.listo(h)).length; }
  /** un marco listo, con su caja; ya no es de acá. null = que se abra como siempre */
  tomar(): { d: HTMLElement, f: HTMLIFrameElement } { const h = this.H.filter((x) => this.listo(x))[0]; if (h) this.H = this.H.filter((x) => x != h); return h || null; }
  soltar() { for (const h of this.H.slice()) this.sacar(h); }
}
/** le dice qué obra es. `u` puede ser una dirección que lleva a otra (/e/<slug>): se la sigue primero. Si no termina en este mismo programa, se abre ahí, como siempre */
export async function arrancar(f: HTMLIFrameElement, u: string, sigue: () => boolean) {
  let x = u; try { const g = new URL(u, window.location.href); if (g.pathname != window.location.pathname) { const r = await fetch(u, { method: "HEAD", credentials: "same-origin" }); if (r.ok) x = r.url; } } catch (e) {} if (!sigue()) return;
  try { const g = new URL(x, window.location.href), w: any = f.contentWindow; if (g.origin == window.location.origin && g.pathname == window.location.pathname && w.moArrancar) { w.moArrancar(g.href); return; } } catch (e) {} f.src = u;
}
