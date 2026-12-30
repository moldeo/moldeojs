import * as THREE from "three";
import { Organo } from "./particlesfractal-organo"; import { TextoOrgano, cualEs } from "./particlesfractal-organo-texto";
/**
 * UN ÓRGANO EN EL BOSQUE (FCA 30-dic-2026: «se fractaliza cada órgano, cada elemento»). El mismo de Partículas Fractales (particlesfractal-organo.ts), del tamaño de una persona: se le puede dar la vuelta caminando.
 * `organo` = cuál (0 ninguno, 1 hueso, 2 piel, 3 nervio, 4 músculo, 5 miembro, 6 articulación) · `organo_corte` = cuán abierto · `organo_aviso` = cada cuántos segundos avisa el nervio · `organo_latido` = latidos por minuto · `organo_tamano` = largo en metros.
 * CON LAS MANOS SIN CONTROL se agarra pellizcando (índice con pulgar) mientras se lo señala o se lo toca, y se suelta al abrir. Ese pellizco no toca nada más.
 * SE AGARRA señalándolo (o con la mano encima) y manteniendo el botón del costado: sigue a la mano, lugar y giro. Con el botón del costado de la otra mano también, separarlas lo agranda. Al soltar queda ahí.
 * Se elige en Ajustar → Órgano. Nace delante de quien lo eligió y crece desde una sola célula. En 0 no existe: no ocupa memoria ni tiempo.
 */
export const ORGANOS = ["ninguno", "hueso", "piel", "nervio", "músculo", "miembro", "articulación"];
const ELEMENTO = [0, 0, 1, 2, 3, 4, 4];
export class OrganoBosque {
  organo: Organo = null; grupo = new THREE.Group(); /** el que está */ cual = 0; private quiso = 0; private hace = 0; private nuevo = false;
  constructor(private B: any) {}
  /** el cartel que lo explica: arriba, mirando a quien lee */ private dicho: TextoOrgano = null;
  private explicar() {
    const B = this.B, O = this.organo, T = this.dicho || (this.dicho = new TextoOrgano()), m = T.malla, c = O.contar(B.enVR ? 4 : 2); if (B.num("organo_texto", 1) < .5) { m.visible = false; return; } if (m.parent != B.Scene) B.Scene.add(m);
    if (c) { T.poner(cualEs(ELEMENTO[this.cual], this.cual == 5 ? 1 : 0), c, Math.round(c[0] + c[1] + c[2] + c[3]), B.num("organo_aviso", 8) > 0, B.num("organo_latido", 20) > 0); m.visible = true; }
    const a = .65 * Math.max(.6, Math.min(1.6, this.estira)), h = a / T.ar, p = this.grupo.position, o = B.cam.position; m.scale.set(a, h, 1); m.position.set(p.x, p.y + O.ancho / 2 * this.grupo.scale.x + h / 2 + .05, p.z); m.lookAt(o.x, m.position.y, o.z);
  }
  private sacar() { if (this.dicho) { this.dicho.soltar(); this.dicho = null; } if (this.organo) { this.grupo.remove(this.organo.giro); this.organo.soltar(); this.organo = null; } if (this.grupo.parent) this.grupo.parent.remove(this.grupo); this.cual = 0; }
  /** a 1,5 m de quien mira, a la altura del pecho, con lo abierto hacia él y un poco de costado */
  private poner() { const c = this.B.cam, f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion); f.y = 0; if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize(); this.grupo.position.copy(c.position).addScaledVector(f, 1.5); this.grupo.position.y -= .2; this.grupo.rotation.set(.18, Math.atan2(-f.x, -f.z) + (this.cual == 5 ? .6 : .2), 0, "YXZ"); this.B.Scene.add(this.grupo); }
  /** las manos que lo tienen: la que manda, dónde lo agarró, y con la otra la distancia al empezar */
  tiene = -1; /** cuál lo señala */ sobre = [false, false]; /** cuánto se agrandó con las manos */ estira = 1; private otra = -1; private lejos0 = 1; private estira0 = 1; private M0 = new THREE.Matrix4(); private antes = [false, false]; private avise = false;
  private toca(q: any): number { const g = this.grupo, O = this.organo; if (!q) return -1; g.updateMatrixWorld(true); const I = new THREE.Matrix4().getInverse(g.matrixWorld), k = g.scale.x, r = new THREE.Ray(q.de.clone().applyMatrix4(I), q.hacia.clone().transformDirection(I)), c = new THREE.Box3(new THREE.Vector3(-O.largo / 2, -O.ancho / 2, -O.ancho / 2), new THREE.Vector3(O.largo / 2, O.ancho / 2, O.ancho / 2)); if (c.distanceToPoint(r.origin) * k < .05) return 0; const p = r.intersectBox(c, new THREE.Vector3()); return p ? p.distanceTo(r.origin) * k : -1; }
  /** una mano sin control no tiene botón del costado: agarra pellizcando */ private aprieta(vr: any, i: number): boolean { return !!vr.agarra[i] || !!(vr.apretado[i] && vr.mano(i)); }
  private uso = [false, false]; /** ¿ese gatillo era el pellizco que lo tenía? Entonces no toca nada más */ gasta(i: number): boolean { const s = i >= 0 && this.uso[i]; if (s) this.uso[i] = false; return s; }
  /** antes de que las manos se ocupen de otra cosa. Dice qué manos están con él */
  manos(vr: any): boolean[] {
    if (!this.organo || !this.grupo.parent || !this.grupo.visible) { this.tiene = this.otra = -1; this.sobre = [false, false]; this.antes = [this.aprieta(vr, 0), this.aprieta(vr, 1)]; return this.sobre; }
    const R = vr.rayos(), g = this.grupo, sin = (m: any) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); return new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)); };
    for (const i of [0, 1]) {
      const a = this.aprieta(vr, i), l = this.toca(R[i]); if (a && !this.antes[i]) this.uso[i] = false; this.sobre[i] = l >= 0 && l < 5 || this.tiene == i || this.otra == i; const s = this.B.adentro.sobre[i], libre = !this.B.lleva && (!s || !!s.abeja || !!s.astro);   // una abeja que pasa por delante no lo tapa; un botón sí
      if (l >= 0 && l < 5 && libre && this.tiene < 0) vr.largo(i, l, true);
      if (a && !this.antes[i]) { if (this.tiene < 0) { const m = this.sobre[i] && libre && vr.control(i); if (m) { this.tiene = i; this.uso[i] = !vr.agarra[i]; g.updateMatrix(); this.M0.getInverse(sin(m)).multiply(sin(g.matrix)); vr.pulso(i); } } else if (R[0] && R[1]) { this.otra = i; this.uso[i] = !vr.agarra[i]; this.lejos0 = Math.max(.05, R[0].de.distanceTo(R[1].de)); this.estira0 = this.estira; vr.pulso(i); } }
      this.antes[i] = a;
    }
    if (this.otra >= 0 && !this.aprieta(vr, this.otra)) this.otra = -1; if (this.tiene >= 0 && !this.aprieta(vr, this.tiene)) { vr.pulso(this.tiene); this.tiene = this.otra = -1; }
    if (this.tiene >= 0) { const m = vr.control(this.tiene); if (m) { sin(m).multiply(this.M0).decompose(g.position, g.quaternion, new THREE.Vector3()); } if (this.otra >= 0 && R[0] && R[1]) this.estira = Math.max(.2, Math.min(4, this.estira0 * R[0].de.distanceTo(R[1].de) / this.lejos0)); }
    if (!this.avise && (this.sobre[0] || this.sobre[1])) { this.avise = true; this.B.adentro.decir(`Para agarrarlo: ${vr.mano(0) || vr.mano(1) ? "pellizcá y mantené" : "mantené el botón del costado"} · con las dos manos, más grande o más chico`, 7000); }
    return this.sobre;
  }
  cuadro(R: any, dt: number) {
    const B = this.B, q = Math.max(0, Math.min(6, Math.round(B.num("organo", 0)))); if (!q) { this.quiso = 0; if (this.cual) this.sacar(); return; }
    if (q != this.quiso) { this.quiso = q; this.hace = 0; } this.hace += dt;
    if (q != this.cual && this.hace > .6) {   // recién cuando se deja de pasar por la lista
      const pata = q > 4; if (this.organo && this.organo.pata != pata) this.sacar(); if (!this.organo) { this.organo = new Organo(R, pata); this.grupo.add(this.organo.giro); } this.cual = q; this.nuevo = true; this.tiene = this.otra = -1; this.estira = 1; this.poner();
    }
    if (!this.organo) return; this.grupo.visible = B.vuela.alza < 1; if (!this.grupo.visible) { if (this.dicho) this.dicho.malla.visible = false; return; }
    const O = this.organo; O.cuadro({ semilla: 7, elemento: ELEMENTO[this.cual], corte: Math.max(0, Math.min(1, B.num("organo_corte", 1))), mezcla: 1, rompe: 0, aviso: Math.max(0, B.num("organo_aviso", 8)), latido: Math.max(0, B.num("organo_latido", 20)), lamina: this.cual == 5 ? 1 : 0, momento: -1, alpha: 1, nuevo: this.nuevo, porPartes: true }, Math.min(.1, dt)); this.nuevo = false;
    const k = Math.max(.1, B.num("organo_tamano", 1.1)) * this.estira / O.largo; this.grupo.scale.setScalar(k); O.plantado(k, (c: any) => B.un.px.value * 900 * 1.7320508 / c.projectionMatrix.elements[5]); this.explicar();
  }
}
