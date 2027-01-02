import * as THREE from "three";
import { rotulo, deRotulo } from "./bosque3d-rotulo";
/**
 * LAS VENTANAS QUE SE MUEVEN Y SE FIJAN (FCA 2-ene-2027, #421: «una barrita abajo para poder mover la ventanita y posicionarla en algún lado, y fijarla si quiero… agarrar los cuadritos estos y poder meter dos o tres para verlos en conjunto»).
 * La ficha de un astro tiene una barrita abajo: gatillo apretado sobre ella y la ventana va con la mano, siempre de frente a quien mira; la palanca (o alejar la mano) la acerca o la aleja.
 * «Fijar», al lado de la ✕, deja ahí una copia quieta, con la fecha de lo que dice, y libera la ficha para otro astro. Hasta tres.
 * Viven en el lugar de la persona (`rig`): caminando con la palanca no quedan atrás, y dando un paso de verdad se las rodea.
 */
export const TOPE = 3; const DEBAJO = .075, LARGO = .34;
function barrita(): any {
  const r = .011, a = LARGO / 2 - r, s = new THREE.Shape(); s.moveTo(-a, -r); s.lineTo(a, -r); s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-a, r); s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const m = new THREE.Mesh(new THREE.ShapeBufferGeometry(s, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 46; m.frustumCulled = false; m.name = "barrita"; return m;
}
export class Ventanas {
  /** las fijas */ L: any[] = []; /** la que se está moviendo */ lleva: any = null; private viva: any; private era = [false, false]; private rig: any = null; private G: any = null; private M = new THREE.Matrix4();
  constructor(private B: any, private T: any) { this.viva = { malla: T.ficha, asa: barrita(), viva: true }; this.viva.asa.visible = false; }
  private todas(): any[] { return this.T.ficha.visible && this.T.fijo ? this.L.concat(this.viva) : this.L; }
  /** qué ventana hay en ese rayo: la más cercana. La ficha viva resuelve sola sus botones, acá sólo su barrita */
  rayo(r: any, i: number): any {
    if (this.lleva && this.lleva.i == i) return { ventana: this.lleva.v, parte: "asa", l: this.lleva.l };
    let m = 1e9, q: any = null; for (const v of this.todas()) {
      const u = r.intersectObject(v.malla)[0]; if (u && u.distance < m) { m = u.distance; q = v.viva ? null : { ventana: v, parte: this.enX(v, u.uv) ? "cerrar" : "", l: m }; }
      const o = v.asa; if (!o.visible) continue; o.updateMatrixWorld(true); const I = new THREE.Matrix4().getInverse(o.matrixWorld), a = r.ray.origin.clone().applyMatrix4(I), b = r.ray.direction.clone().transformDirection(I), t = -a.z / b.z; if (!(t > 0)) continue; const x = a.x + b.x * t, y = a.y + b.y * t; if (Math.abs(x) > LARGO / 2 + .05 || y > .034 || y < -.07) continue; const P = o.localToWorld(new THREE.Vector3(x, y, 0)), l = P.distanceTo(r.ray.origin); if (l < m) { m = l; q = { ventana: v, parte: "asa", l }; }
    } return q;
  }
  private enX(v: any, uv: any): boolean { return Math.hypot(uv.x * v.ancho - 958, (1 - uv.y) * v.alto - 66) < 74; }
  /** deja una copia quieta de la ficha de ahora. "" = hecho; si no, por qué no */
  fijar(): string {
    const T = this.T; if (!T.fijo || !this.rig) return ""; if (this.L.length >= TOPE) return "Ya hay tres ventanas fijas: cerrá una con la ✕"; const de: HTMLCanvasElement = T.copia(), RR = de.width - 1306, cv = document.createElement("canvas"); cv.width = 1024 + 14 + RR; cv.height = de.height; const c = cv.getContext("2d");
    c.drawImage(de, 0, 0, 1024, de.height, 0, 0, 1024, de.height); c.drawImage(de, 1306, 0, RR, de.height, 1038, 0, RR, de.height);   // el texto y la rueda, sin los botones de los días
    const malla: any = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: rotulo(cv), transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); malla.renderOrder = 44; malla.name = "ventana"; malla.frustumCulled = false;
    const w = 1.05 * cv.width / 1024, f = T.ficha, v: any = { malla, asa: barrita(), ancho: cv.width, alto: cv.height, cv, n: T.fijo, q: f.quaternion.clone(), p: f.position.clone().add(new THREE.Vector3((w - f.scale.x) / 2, 0, 0).applyQuaternion(f.quaternion)) }; malla.scale.set(w, w * cv.height / cv.width, 1); this.aca(v); this.G.add(malla, v.asa); this.L.push(v); this.poner(v); T.tocar(T.fijo); return "";
  }
  cerrar(v: any) { const i = this.L.indexOf(v); if (i < 0) return; this.L.splice(i, 1); if (this.lleva && this.lleva.v == v) this.lleva = null; this.G.remove(v.malla, v.asa); v.malla.geometry.dispose(); v.malla.material.map.dispose(); v.malla.material.dispose(); v.asa.geometry.dispose(); v.asa.material.dispose(); }
  soltar() { for (const v of this.L.slice()) this.cerrar(v); this.lleva = null; this.era = [false, false]; this.viva.asa.visible = false; }
  /** la palanca, mientras se la lleva: más lejos o más cerca */
  acercar(v: number): boolean { const q = this.lleva; if (!q) return false; q.l0 = Math.max(.45, Math.min(7, q.l0 * Math.exp(v * .7))); return true; }
  /** del mundo al lugar de la persona, que es donde queda guardada */
  private aca(v: any) { const I = new THREE.Matrix4().getInverse(this.rig.matrixWorld); v.lp = v.p.clone().applyMatrix4(I); v.lq = new THREE.Quaternion().setFromRotationMatrix(this.rig.matrixWorld).inverse().multiply(v.q); }
  private alla(v: any) { v.p = v.lp.clone().applyMatrix4(this.rig.matrixWorld); v.q = new THREE.Quaternion().setFromRotationMatrix(this.rig.matrixWorld).multiply(v.lq); }
  private poner(v: any) { v.malla.position.copy(v.p); v.malla.quaternion.copy(v.q); }
  /** antes de dibujar la ficha viva: dónde la dejaron, o null si sigue a su astro */
  puesta(): any { const v = this.viva; if (!v.lp || !this.rig) return null; this.alla(v); return v; }
  /** el astro cambió o se cerró: la próxima ficha vuelve a salir junto al suyo */
  olvidar() { this.viva.lp = null; if (this.lleva && this.lleva.v == this.viva) this.lleva = null; }
  /** cada cuadro, después de la ficha viva */
  cuadro(vr: any, G: any, sobre: any[], dt: number) {
    this.rig = vr.rig; this.rig.updateMatrixWorld(true); this.G = G; if (!this.viva.asa.parent) G.add(this.viva.asa); const ojo = this.B.cam.position, R = vr.rayos();
    for (const i of [0, 1]) { const a = !!vr.apretado[i], s = sobre[i]; if (a && !this.era[i] && !this.lleva && s && s.ventana && s.parte == "asa" && R[i]) this.agarrar(i, s, R[i], ojo); this.era[i] = a; }
    const q = this.lleva; if (q) { const r = R[q.i]; if (!vr.apretado[q.i] || this.todas().indexOf(q.v) < 0) { this.lleva = null; vr.pulso(q.i); } else if (r) this.mover(q, r, ojo, dt); }
    for (const v of this.L) { this.alla(v); this.poner(v); }
    this.viva.asa.visible = this.T.ficha.visible && !!this.T.fijo;
    for (const v of this.todas()) { const o = v.asa, m = v.malla, on = !!(q && q.v == v) || sobre.some((s) => s && s.ventana == v && s.parte == "asa"); o.quaternion.copy(m.quaternion); o.position.copy(m.position).add(new THREE.Vector3(0, -m.scale.y / 2 - DEBAJO, .002).applyQuaternion(m.quaternion)); o.material.opacity = (on ? 1 : .55) * (v.viva ? m.material.opacity : 1); o.material.color.setHex(on ? 0xdff5b0 : 0xffffff); const k = on ? 1.25 : 1; o.scale.set(k, k, 1);
      if (!v.viva) { const x = sobre.some((s) => s && s.ventana == v && s.parte == "cerrar"); if (x != !!v.x) { v.x = x; equis(v.cv.getContext("2d"), x); m.material.map.needsUpdate = true; } } }
  }
  private agarrar(i: number, s: any, r: any, ojo: any) {
    const v = s.ventana, m = v.malla, P = r.hacia.clone().multiplyScalar(s.l).add(r.de); if (v.viva) this.T.quieta(); this.lleva = { i, v, l: s.l, l0: s.l, h: Math.max(.15, r.de.distanceTo(ojo)), d: P.sub(m.position).applyQuaternion(m.quaternion.clone().inverse()) }; v.p = m.position.clone(); v.q = m.quaternion.clone(); this.aca(v);
  }
  private o = new THREE.Object3D();
  private mover(q: any, r: any, ojo: any, dt: number) {
    const v = q.v, h = Math.max(.15, r.de.distanceTo(ojo)); q.l = Math.max(.4, Math.min(7, q.l0 * Math.pow(h / q.h, 1.5)));   // estirar el brazo la aleja, como en el casco
    const P = r.hacia.clone().multiplyScalar(q.l).add(r.de); this.o.position.copy(P); this.o.lookAt(ojo); const k = 1 - Math.exp(-dt * 16), Q = this.o.quaternion, p = P.sub(q.d.clone().applyQuaternion(Q)); this.alla(v); v.q.slerp(Q, k); v.p.lerp(p, k); this.aca(v); this.poner(v);
  }
}
/** la ✕ de una ventana, en (958, 66) de su lienzo */
export function equis(c: CanvasRenderingContext2D, on: boolean) { c.beginPath(); c.arc(958, 66, 46, 0, 7); c.fillStyle = on ? "#dff5b0" : "rgb(14,30,36)"; c.fill(); c.lineWidth = 4; c.strokeStyle = on ? "#f4ffd8" : "#4f8a86"; c.stroke(); c.beginPath(); c.moveTo(940, 48); c.lineTo(976, 84); c.moveTo(976, 48); c.lineTo(940, 84); c.lineWidth = 8; c.strokeStyle = on ? "#10201f" : "#f2ead6"; c.stroke(); }
/** la chinche, al lado de la ✕ */
export function chinche(c: CanvasRenderingContext2D, on: boolean) { const x = 848, y = 66; c.beginPath(); c.arc(x, y, 46, 0, 7); c.fillStyle = on ? "#dff5b0" : "rgb(14,30,36)"; c.fill(); c.lineWidth = 4; c.strokeStyle = on ? "#f4ffd8" : "#4f8a86"; c.stroke(); c.strokeStyle = c.fillStyle = on ? "#10201f" : "#f2ead6"; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 15, y - 25); c.lineTo(x + 15, y - 25); c.moveTo(x - 20, y + 5); c.lineTo(x + 20, y + 5); c.moveTo(x, y + 5); c.lineTo(x, y + 29); c.stroke(); c.beginPath(); c.moveTo(x - 9, y - 24); c.lineTo(x + 9, y - 24); c.lineTo(x + 13, y + 5); c.lineTo(x - 13, y + 5); c.closePath(); c.fill(); }
