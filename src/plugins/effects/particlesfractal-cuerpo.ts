import * as THREE from "three"; import { Tejido, leerCodigo } from "./particlesfractal-tejido";
/**
 * EL CUERPO DE CADA UNO: lo que une las dos escalas (FCA, 1-ene-2027: «que después se pueda instanciar, por ejemplo, una hormiga con otro sistema de partículas»).
 * Un organismo de `tejido` crece una sola vez, desde una célula y con su propio código genético, y se guarda visto desde arriba en dieciséis posturas: un paso entero.
 * La bandada (`vestido` 6) pone ese cuerpo en cada individuo. Mientras crece, crecen todos.
 *
 * SE HEREDA: con `cuerpo_varia` > 0 hay cuatro LINAJES. Cada uno cría su organismo con el mismo código un poco cambiado (las reglas, y también las patas y el talle). La madre de cada uno sale de su número, sin el bit más alto,
 * así que los dos bits más bajos no cambian nunca de madre a hija: dicen el linaje.   textura: M×M posturas, de izquierda a derecha y de abajo hacia arriba; dieciséis por linaje
 */
export const LINAJES = 4, POSTURAS = 16; const LADO = 256;
export class Cuerpo {
  /** 0..1: cuánto creció */ hecho = 0; /** cuántas posturas hay para usar: 1 mientras crece, 16 al final */ posturas = 1; /** 1 o 4 */ linajes = 1; /** posturas por fila */ M = 4; rt: any = null; tejidos: Tejido[] = []; /** lo que le tocó a cada linaje */ recetas: any[] = []; /** desde dónde se lo mira: de arriba, con la cabeza hacia +x */ gx = 3.14159265; gy = 0; private clave = "";
  constructor(private R: any) { }
  get textura(): any { return this.rt && this.rt.texture; }
  /** el organismo del primer linaje */ get tejido(): Tejido { return this.tejidos[0]; }
  /** el mismo código, un poco cambiado. El primero queda como está escrito */
  private receta(p: any, v: number, varia: number): any {
    if (!v || !varia) return p; let n = 0; const az = () => { const x = Math.sin((p.semilla % 997 + 1) * 12.9898 + v * 78.233 + n++ * 37.719) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }, d = leerCodigo(p.codigo).datos, por = (x: number, k: number) => x * (1 + az() * varia * k);
    for (let i = 0; i < d.length; i += 8) if (d[i + 2]) { const k = d[i + 6] || .08; d[i + 1] = por(d[i + 1], k); d[i + 3] = por(d[i + 3], k); } return Object.assign({}, p, { genes: d, largo: por(p.largo, .5), grueso: por(p.grueso, .4), abre: por(p.abre, .12), anda: por(p.anda, .3), talles: p.talles.map((x: number) => Math.max(.15, Math.min(1, por(x, .35)))), colores: p.colores.map((c: number[], i: number) => i ? c : c.map((x) => Math.max(0, Math.min(1, por(x, .35))))) });
  }
  private retrato(v: number, i: number, zoom = 1) { const T = this.tejidos[v], r = this.rt, k = v * POSTURAS + i, x = (k % this.M) * LADO, y = Math.floor(k / this.M) * LADO; (T as any).escala = 0; T.vestir(LADO, LADO, 1, { gx: -this.gx, gy: this.gy, zoom, x: 0, y: 0 }); r.viewport.set(x, y, LADO, LADO); r.scissor.set(x, y, LADO, LADO); r.scissorTest = true; this.R.setRenderTarget(r); this.R.clear(true, true, false); this.R.render(T.Scene, T.cam); return (T as any).escala; }
  /** `p` = los parámetros de un tejido · `dt` = segundos · `tarda` = en cuántos segundos crece (0 = ya) · `varia` = cuánto cambia entre linajes */
  crecer(p: any, dt: number, tarda: number, varia = 0) {
    const k = JSON.stringify(p) + [this.gx, this.gy, varia]; if (k != this.clave) { this.clave = k; this.hecho = 0; this.posturas = 1; const L = varia > 0 ? LINAJES : 1; if (L != this.linajes || !this.rt) { this.soltar(); this.linajes = L; this.M = L > 1 ? 8 : 4; for (let i = 0; i < L; i++) this.tejidos.push(new Tejido(this.R)); this.rt = new THREE.WebGLRenderTarget(LADO * this.M, LADO * this.M, { format: THREE.RGBAFormat, minFilter: THREE.LinearMipMapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: true } as any); } this.recetas = this.tejidos.map((T, v) => { T.t = 0; return this.receta(p, v, varia); }); }
    if (this.hecho >= 1 || tarda > 0 && dt <= 0 && this.hecho > 0) return; const fin = p.ciclos + 18, q = (v: number, m: number) => Object.assign({}, this.recetas[v], { momento: m, repite: false }), T0 = this.tejidos[0], m = tarda > 0 ? Math.min(fin, T0.t + Math.min(.6, fin / tarda * dt)) : fin; let menos = fin;
    this.tejidos.forEach((T, v) => { for (let i = 0; i < 400; i++) { T.cuadro(q(v, m), 0); if (tarda > 0 || T.t >= m - 1e-3) break; } T.leer(); menos = Math.min(menos, T.t); });
    if (menos < fin - 1e-3) { this.hecho = Math.min(.999, menos / fin); this.posturas = 1; this.tejidos.forEach((T, v) => this.retrato(v, 0)); return; }
    /* todos a la misma escala: el que salió más grande se ve más grande */ const e = this.tejidos.map((T, v) => this.retrato(v, 0)), chica = Math.min.apply(null, e); this.tejidos.forEach((T, v) => { for (let i = 0; i < POSTURAS; i++) { T.cuadro(q(v, fin + i * 2 / POSTURAS), 0); this.retrato(v, i, chica / e[v]); } }); this.hecho = 1; this.posturas = POSTURAS;
  }
  soltar() { for (const T of this.tejidos) T.soltar(); this.tejidos = []; if (this.rt) this.rt.dispose(); this.rt = null; }
}
