import * as THREE from "three"; import { Tejido } from "./particlesfractal-tejido";
/**
 * EL CUERPO DE CADA UNO: lo que une las dos escalas (FCA, 1-ene-2027: «que después se pueda instanciar, por ejemplo, una hormiga con otro sistema de partículas»).
 * Un organismo de `tejido` crece una sola vez, desde una célula y con su propio código genético, y se guarda visto desde arriba en dieciséis posturas: un paso entero.
 * La bandada (`vestido` 6) pone ese cuerpo en cada individuo. Mientras crece, crecen todos.   textura: 4×4 posturas, de izquierda a derecha y de abajo hacia arriba
 */
const LADO = 256, M = 4;
export class Cuerpo {
  /** 0..1: cuánto creció */ hecho = 0; /** cuántas posturas hay para usar: 1 mientras crece, 16 al final */ posturas = 1; rt: any; tejido: Tejido; /** desde dónde se lo mira: de arriba, con la cabeza hacia +x */ gx = 3.14159265; gy = 0; private clave = "";
  constructor(private R: any) { this.tejido = new Tejido(R); this.rt = new THREE.WebGLRenderTarget(LADO * M, LADO * M, { format: THREE.RGBAFormat, minFilter: THREE.LinearMipMapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: true } as any); }
  get textura(): any { return this.rt.texture; }
  private retrato(i: number) { const T = this.tejido, r = this.rt, x = (i % M) * LADO, y = Math.floor(i / M) * LADO; (T as any).escala = 0; T.vestir(LADO, LADO, 1, { gx: -this.gx, gy: this.gy, zoom: 1, x: 0, y: 0 }); r.viewport.set(x, y, LADO, LADO); r.scissor.set(x, y, LADO, LADO); r.scissorTest = true; this.R.setRenderTarget(r); this.R.clear(true, true, false); this.R.render(T.Scene, T.cam); }
  /** `p` = los parámetros de un tejido · `dt` = segundos · `tarda` = en cuántos segundos crece (0 = ya) */
  crecer(p: any, dt: number, tarda: number) {
    const k = JSON.stringify(p) + this.gx + "," + this.gy; if (k != this.clave) { this.clave = k; this.hecho = 0; this.posturas = 1; this.tejido.t = 0; } if (this.hecho >= 1) return;
    const T = this.tejido, fin = p.ciclos + 18, q = (m: number) => Object.assign({}, p, { momento: m, repite: false }); if (tarda > 0 && dt <= 0 && this.hecho > 0) return;
    let m = tarda > 0 ? Math.min(fin, T.t + Math.min(.6, fin / tarda * dt)) : fin; for (let i = 0; i < 400; i++) { T.cuadro(q(m), 0); if (tarda > 0 || T.t >= m - 1e-3) break; }
    if (T.t < fin - 1e-3) { this.hecho = Math.min(.999, T.t / fin); T.leer(); this.retrato(0); this.posturas = 1; return; }
    T.leer(); for (let i = 0; i < M * M; i++) { T.cuadro(q(fin + i * 2 / (M * M)), 0); this.retrato(i); } this.hecho = 1; this.posturas = M * M;
  }
  soltar() { this.tejido.soltar(); this.rt.dispose(); }
}
