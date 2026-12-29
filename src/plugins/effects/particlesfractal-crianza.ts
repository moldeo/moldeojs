import { Tejido, frases, leerCodigo } from "./particlesfractal-tejido";
/**
 * CRIANZA: varios organismos de Tejido a la vez (parámetro `criar` = cuántos). Se toca uno y los demás pasan a ser sus hijos, con cambios chicos en el código y en el cuerpo (FCA, 29-dic-2026).
 * Elige una persona: la máquina propone, no puntúa. Todos nacen con la misma semilla: lo que los hace distintos es lo heredado.
 * El elegido se queda donde está y sigue viviendo; sus hijos empiezan de una sola célula.
 */
export interface Herencia { codigo: Float32Array; cuerpo: { [k: string]: number }; }
/** lo que se hereda además del código · cuánto cambia (en proporción) · entre qué y qué */
const CUERPO: { [k: string]: number[] } = { junta: [.5, 2.5, 60], abre: [.5, 20, 150], largo: [.8, 1, 34], grueso: [.6, .4, 4], cae: [.6, 0, 1.8], anda: [.5, .05, .7], onda: [.7, 0, .4] };
export class Crianza {
  T: Tejido[] = []; G: Herencia[] = []; generacion = 0; /** el lugar del elegido */ madre = 0; private antes: { G: Herencia[], madre: number }[] = []; private clave = ""; private semilla = 1; private visto = 0; private caja: HTMLElement = null; private baja: any = null; private cols = 1; private filas = 1;
  /** deja al elegido en la escena: escribe su código y su cuerpo en los parámetros. Lo pone el plugin; sólo se ofrece en Edit */ guardar: (codigo: string, cuerpo: { [k: string]: number }) => boolean = null; editando: () => boolean = () => false; private sigue = false; private avisa = 0;
  constructor(private R: any) {
    const cv: HTMLElement = R.domElement; window.addEventListener("pointerdown", (e: PointerEvent) => { this.baja = this.activo && this.lienzo(e) && e.button == 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    window.addEventListener("pointerup", (e: PointerEvent) => { const b = this.baja; this.baja = null; if (!b || b.id != e.pointerId || !this.activo || performance.now() - b.t > 400 || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 8) return; const r = cv.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * this.cols) + this.cols * Math.floor((e.clientY - r.top) / r.height * this.filas); if (i >= 0 && i < this.G.length) this.elegir(i); });
  }
  private get activo() { return performance.now() - this.visto < 500; }
  private lienzo(e: any) { const t = e.target as HTMLElement; return !!t && (t === this.R.domElement || t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect"); }
  /** azar que se repite: la misma semilla y las mismas elecciones dan siempre la misma familia */
  private dado(n: number) { let a = (this.semilla * 7919 + n * 104729) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  /** un hijo: cada número se corre un poco. `cambio` = cuánto (0 = igual a la madre) */
  hijo(m: Herencia, cambio: number, n: number): Herencia {
    const r = this.dado(n), c = new Float32Array(m.codigo), q = () => (r() + r() - 1), cuerpo: any = {};
    for (let i = 0; i < 8; i++) { const k = i * 8; if (!c[k + 2]) continue; const v = Math.max(.2, c[k + 6]), u = q(), f = q(); if (c[k + 4]) c[k + 1] *= 1 + u * v * cambio; c[k + 3] *= 1 + f * v * cambio; }
    for (const k of Object.keys(CUERPO)) { const [v, a, b] = CUERPO[k]; cuerpo[k] = Math.max(a, Math.min(b, m.cuerpo[k] * (1 + q() * v * cambio))); } return { codigo: c, cuerpo };
  }
  private criar(n: number, cambio: number) { const m = this.G[this.madre]; this.G = Array.from({ length: n }, (_, i) => i == this.madre ? m : this.hijo(m, cambio, this.generacion * 64 + i + 1)); }
  private cambio = 1;
  elegir(i: number) { if (!this.G[i]) return; this.antes.push({ G: this.G, madre: this.madre }); this.madre = i; this.generacion++; this.criar(this.G.length, this.cambio); this.rotular(); }
  volver() { const a = this.antes.pop(); if (!a) return; this.G = a.G; this.madre = a.madre; this.generacion--; this.rotular(); }
  /** el código de uno, en frases: se puede pegar en el .cfg */
  codigo(i: number): string { return frases(this.G[i].codigo); }
  /** `p` = los mismos parámetros que un tejido solo */
  cuadro(p: any, n: number, cambio: number, dt: number) {
    const crece = `si vecinas menos de ${p.lugar}, dividir 1; si ciclo mas de 4, frenar 0.09 por vecinas; siempre, alargar ${p.alarga}`, k = [n, p.semilla, p.codigo, p.lugar, p.alarga].concat(Object.keys(CUERPO).map((x) => p[x])).join("|"); this.visto = performance.now(); this.cambio = cambio;
    if (k != this.clave && this.sigue) { this.clave = k; this.sigue = false; }   // lo que cambió lo escribió «Dejarlo en la escena»: la familia sigue como está
    if (k != this.clave) { this.clave = k; this.semilla = p.semilla; this.generacion = 0; this.madre = 0; this.antes = []; const cuerpo: any = {}; for (const x of Object.keys(CUERPO)) cuerpo[x] = p[x]; this.G = [{ codigo: leerCodigo(p.codigo || crece).datos, cuerpo }]; this.criar(n, cambio); while (this.T.length > n) this.T.pop().soltar(); while (this.T.length < n) this.T.push(new Tejido(this.R)); this.rotular(); }
    this.T.forEach((t, i) => t.cuadro(Object.assign({}, p, this.G[i].cuerpo, { genes: this.G[i].codigo, repite: false }), dt)); if (this.caja) { this.caja.style.display = ""; (this.caja.children[2] as HTMLElement).style.display = this.guardar && this.editando() ? "" : "none"; if (this.avisa && performance.now() > this.avisa) { this.avisa = 0; this.rotular(); } }
  }
  /** cada uno en su cuadro. `pinta` = dibuja una escena en ese pedazo del lienzo (x, y desde abajo) */
  dibujar(w: number, h: number, dt: number, v: any, pinta: (T: Tejido, x: number, y: number, w: number, h: number) => void) {
    const n = this.T.length; let mejor = 0; for (let c = 1; c <= n; c++) { const f = Math.ceil(n / c), l = Math.min(w / c, h / f * 1.35); if (l > mejor) { mejor = l; this.cols = c; this.filas = f; } }
    const W = Math.floor(w / this.cols), H = Math.floor(h / this.filas); this.T.forEach((t, i) => { t.vestir(W, H, dt, v); pinta(t, i % this.cols * W, h - (Math.floor(i / this.cols) + 1) * H, W, H); });
  }
  private rotular() {
    if (!this.caja) { const c = this.caja = document.createElement("div"); c.className = "mo-crianza"; c.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:40;display:flex;gap:10px;align-items:center;font:500 14px system-ui,sans-serif;color:#e8f2ee;background:rgba(10,22,20,.78);padding:8px 14px;border-radius:20px;width:max-content;max-width:92vw;box-sizing:border-box"; c.appendChild(document.createElement("span")); const b = document.createElement("button"); b.textContent = "Volver"; b.style.cssText = "flex:none;font:inherit;color:#0b1a17;background:#e6f5c8;border:0;border-radius:14px;padding:5px 12px;cursor:pointer"; b.onclick = () => this.volver(); c.appendChild(b); const g = b.cloneNode() as HTMLElement; g.textContent = "Dejarlo en la escena"; g.style.display = "none"; g.onclick = () => this.dejar(); c.appendChild(g); document.body.appendChild(c); setInterval(() => { if (!this.activo) c.style.display = "none"; }, 500); }
    (this.caja.children[0] as HTMLElement).textContent = this.generacion ? `Generación ${this.generacion}. Tocá el que quieras que siga` : "Tocá uno: los demás van a ser sus hijos"; (this.caja.children[1] as HTMLElement).style.display = this.antes.length ? "" : "none";
  }
  /** el elegido pasa a ser el de la escena; como todo cambio de Edit, se deshace, va al borrador y recién con Guardar queda en el proyecto */
  dejar() { const m = this.G[this.madre]; if (!m || !this.guardar) return; this.sigue = true; const bien = this.guardar(frases(m.codigo), m.cuerpo); if (!bien) this.sigue = false; this.avisa = performance.now() + 3500; (this.caja.children[0] as HTMLElement).textContent = bien ? "El elegido quedó en la escena. Falta guardar el proyecto" : "No se pudo dejar en la escena"; }
  soltar() { this.T.forEach((t) => t.soltar()); this.T = []; if (this.caja) this.caja.remove(); this.caja = null; this.clave = ""; }
}
