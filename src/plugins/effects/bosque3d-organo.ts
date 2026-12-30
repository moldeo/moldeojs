import * as THREE from "three";
import { Organo } from "./particlesfractal-organo";
/**
 * UN ÓRGANO EN EL BOSQUE (FCA 30-dic-2026: «se fractaliza cada órgano, cada elemento»). El mismo de Partículas Fractales (particlesfractal-organo.ts), del tamaño de una persona: se le puede dar la vuelta caminando.
 * `organo` = cuál (0 ninguno, 1 hueso, 2 piel, 3 nervio, 4 músculo, 5 miembro, 6 articulación) · `organo_corte` = cuán abierto · `organo_aviso` = cada cuántos segundos avisa el nervio · `organo_tamano` = largo en metros.
 * Se elige en Ajustar → Órgano. Nace delante de quien lo eligió y crece desde una sola célula. En 0 no existe: no ocupa memoria ni tiempo.
 */
export const ORGANOS = ["ninguno", "hueso", "piel", "nervio", "músculo", "miembro", "articulación"];
const ELEMENTO = [0, 0, 1, 2, 3, 4, 4];
export class OrganoBosque {
  organo: Organo = null; grupo = new THREE.Group(); /** el que está */ cual = 0; private quiso = 0; private hace = 0; private nuevo = false;
  constructor(private B: any) {}
  private sacar() { if (this.organo) { this.grupo.remove(this.organo.giro); this.organo.soltar(); this.organo = null; } if (this.grupo.parent) this.grupo.parent.remove(this.grupo); this.cual = 0; }
  /** a 1,5 m de quien mira, a la altura del pecho, con lo abierto hacia él y un poco de costado */
  private poner() { const c = this.B.cam, f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion); f.y = 0; if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize(); this.grupo.position.copy(c.position).addScaledVector(f, 1.5); this.grupo.position.y -= .2; this.grupo.rotation.set(.18, Math.atan2(-f.x, -f.z) + (this.cual == 5 ? .6 : .2), 0, "YXZ"); this.B.Scene.add(this.grupo); }
  cuadro(R: any, dt: number) {
    const B = this.B, q = Math.max(0, Math.min(6, Math.round(B.num("organo", 0)))); if (!q) { this.quiso = 0; if (this.cual) this.sacar(); return; }
    if (q != this.quiso) { this.quiso = q; this.hace = 0; } this.hace += dt;
    if (q != this.cual && this.hace > .6) {   // recién cuando se deja de pasar por la lista
      const pata = q > 4; if (this.organo && this.organo.pata != pata) this.sacar(); if (!this.organo) { this.organo = new Organo(R, pata); this.grupo.add(this.organo.giro); } this.cual = q; this.nuevo = true; this.poner();
    }
    if (!this.organo) return; this.grupo.visible = B.vuela.alza < 1; if (!this.grupo.visible) return;
    const O = this.organo; O.cuadro({ semilla: 7, elemento: ELEMENTO[this.cual], corte: Math.max(0, Math.min(1, B.num("organo_corte", 1))), mezcla: 1, rompe: 0, aviso: Math.max(0, B.num("organo_aviso", 8)), lamina: this.cual == 5 ? 1 : 0, momento: -1, alpha: 1, nuevo: this.nuevo, porPartes: true }, Math.min(.1, dt)); this.nuevo = false;
    const k = Math.max(.1, B.num("organo_tamano", 1.1)) / O.largo; this.grupo.scale.setScalar(k); O.plantado(k, (c: any) => B.un.px.value * 900 * 1.7320508 / c.projectionMatrix.elements[5]);
  }
}
