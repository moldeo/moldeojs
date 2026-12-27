import * as THREE from "three";
import { Planeta } from "./planeta-geodesico";
/**
 * LA MIRADA DEL ÁGUILA (FCA 27-dic-2026): del bosque se sube entre las nubes hasta ver el planeta, con una isla por proyecto; tocar una isla baja al bosque, frente a su árbol.
 * `aguila` 1 en el .cfg muestra el botón; 0 (por defecto) = no existe: no crea ni calcula nada. El bosque y el planeta son dos escenas: se cambian adentro de la nube. Por ahora, sin casco.
 */
const SU = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, CERCA = .035, MAX = 24;
export class Aguila {
  /** 0 en el bosque · 1 sube entre los árboles · 2 en el planeta · 3 baja hacia una isla · 4 baja entre los árboles */
  fase = 0; P: Planeta = null; private S: any = null; private cam: any = null; private u = 0; private L: any[] = []; private B: any; private d = new THREE.Vector3(0, 0, 1); private n = new THREE.Vector3(0, 1, 0); private h = CERCA; private viaje: any = null; private t = 0; private yaw = 0; private pitch = 0; private nube: HTMLElement = null; private caja: HTMLElement = null; private isla = 0; private gira = true; private hay = false;
  constructor(B: any) { this.B = B; }
  get va(): boolean { return this.fase == 1 || this.fase == 2; }
  get activa(): boolean { return this.fase > 0; }
  private get corto(): number { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? .15 : 1; }
  /** ¿cambió el .cfg? Entonces la barra de miradas se rehace */
  mira(): boolean { const h = this.B.num("aguila", 0) > .5, c = h != this.hay; this.hay = h; return c; }
  subir() {
    if (this.va || !this.B.todos.length) return; const B = this.B; if (this.fase == 3) { this.viaje = null; this.fase = 2; this.trepar(); return; }
    this.fase = 1; this.u = 0; B.viaje = null; let m = 1e9; this.islas(); this.isla = 0; this.L.forEach((o, i) => { const l = Math.hypot(o.x - B.pos.x, o.z - B.pos.z); if (l < m) { m = l; this.isla = i; } });   // se sale por la isla del árbol más cercano
  }
  /** `i` = a qué isla; sin decir nada, a la que se tiene enfrente */
  bajar(i = -1) {
    if (this.fase == 1) { this.fase = 4; this.u = 1 - this.u; this.isla = -1; return; } if (this.fase != 2) return;
    if (i < 0) { let m = -2; this.P.lugares.forEach((v, j) => { const k = v.dot(this.d); if (k > m) { m = k; i = j; } }); }
    this.isla = i; this.fase = 3; const v = this.P.lugares[i].clone(); this.viaje = { a: this.d.clone(), b: v.addScaledVector(this.n, -.06).normalize(), h0: this.h, h1: CERCA, u: 0, T: 3.2 * this.corto };
  }
  /** al ponerse el casco, o si el bosque cambia: vuelve al suelo sin viaje */
  cortar() { if (!this.fase) return; this.fase = 0; this.viaje = null; this.tapar(0); if (this.caja) this.caja.style.display = "none"; this.B.botones(); }
  private islas() {
    const L = this.B.todos.slice().sort((a: any, b: any) => b.d.piezas.length - a.d.piezas.length).slice(0, MAX), m = Math.max(1, ...L.map((o: any) => o.d.piezas.length)), s = Math.max(1, ...L.map((o: any) => (o.d.senales || []).length)), I = L.map((o: any) => ({ alto: o.d.piezas.length / m, color: (o.d.senales || []).length / s }));
    if (this.P && this.P.islas.length != L.length) { this.P.soltar(); this.P = null; } if (!this.S) { this.S = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(45, 1, .01, 200); }
    if (!this.P) { this.P = new Planeta(I); this.S.add(this.P.grupo); } else this.P.setIslas(I); this.L = L; this.carteles();
  }
  /** los nombres son botones de verdad: se llega con el teclado */
  private carteles() {
    if (!this.caja) { this.caja = document.createElement("div"); this.caja.id = "bosque3d-islas"; this.caja.style.cssText = "position:fixed;inset:0;z-index:38;pointer-events:none;overflow:hidden;display:none"; document.body.appendChild(this.caja); } this.caja.innerHTML = "";
    this.L.forEach((o, i) => { const b = document.createElement("button"), n = o.d.piezas.length, s = document.createElement("span"); b.style.cssText = "position:absolute;left:0;top:0;border:0;border-radius:10px;background:rgba(5,10,16,.62);color:#f1fbf8;font:600 15px/1.25 system-ui,sans-serif;padding:6px 12px;min-height:44px;white-space:nowrap;cursor:pointer;pointer-events:auto"; b.textContent = o.d.nombre; s.style.cssText = "display:block;font-weight:400;font-size:13px"; s.textContent = n == 1 ? "1 obra" : n + " obras"; b.appendChild(s); b.onclick = () => this.bajar(i); this.caja.appendChild(b); });
  }
  private tapar(k: number) {
    if (!this.nube) { if (k <= 0) return; this.nube = document.createElement("div"); this.nube.id = "bosque3d-nube"; this.nube.style.cssText = "position:fixed;inset:0;z-index:37;pointer-events:none;background:radial-gradient(circle at 50% 40%,#dfe8ee,#9fb4c2)"; document.body.appendChild(this.nube); } this.nube.style.opacity = "" + k; this.nube.style.display = k > .002 ? "" : "none";
  }
  private get lejos(): number { return Math.max(2.1, 1.35 / Math.sin(Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * Math.min(1, this.cam.aspect))) - 1); }
  private trepar() { this.viaje = { a: this.d.clone(), b: this.d.clone(), h0: this.h, h1: this.lejos, u: 0, T: 3.4 * this.corto }; }
  /** mientras se sube o se baja entre los árboles, sólo mueve la cámara del bosque. Devuelve true cuando lo que se ve es el planeta y el bosque descansa */
  cuadro(R: any, dt: number, w: number, h: number): boolean {
    const B = this.B; if (!this.fase) return false;
    if (this.fase == 1 || this.fase == 4) {
      this.u = Math.min(1, this.u + dt / (1.7 * this.corto)); const k = this.fase == 1 ? this.u : 1 - this.u, e = k * k; B.cam.position.y += 24 * e; B.cam.rotation.x += (-.75 - B.cam.rotation.x) * SU(0, 1, k); B.cam.updateMatrixWorld(); this.tapar(SU(.5, .97, k));
      if (this.u < 1) return false; if (this.fase == 4) { this.fase = 0; this.tapar(0); return false; }
      this.fase = 2; this.t = 0; this.P.listas = 0; this.gira = true; this.d.copy(this.P.lugares[this.isla]); this.n.set(0, 1, 0).addScaledVector(this.d, -this.d.y).normalize(); this.d.addScaledVector(this.n, -.06).normalize(); this.h = CERCA; this.viaje = null; this.yaw = B.yaw; this.pitch = B.pitch; this.cam.fov = w < h ? 58 : 45; this.cam.aspect = w / h;
    }
    const P = this.P, dy = B.yaw - this.yaw, dp = B.pitch - this.pitch, k = B.tecla, x = ((k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0)) * dt * .9, y = ((k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0)) * dt * .9; B.yaw = this.yaw; B.pitch = this.pitch;
    if (P.listas) this.t += dt; if (P.listas && !this.viaje && this.fase == 2 && this.h == CERCA) this.trepar();
    if (dy || dp || x || y) { this.gira = false; const s = Math.min(1, this.h) * .8; this.girar(dy * s - x * s, dp * s + y * s); } else if (this.gira && !this.viaje) this.girar(-dt * .04, 0);
    const v = this.viaje; if (v) {
      v.u = Math.min(1, v.u + dt / v.T); const s = SU(0, 1, v.u), an = v.a.angleTo(v.b); this.h = Math.exp(Math.log(v.h0) + (Math.log(v.h1) - Math.log(v.h0)) * s);
      if (an > 1e-4) { const d = v.a.clone().applyAxisAngle(v.a.clone().cross(v.b).normalize(), an * SU(0, 1, Math.min(1, s * 1.5))); this.n.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(this.d, d)); this.d.copy(d); this.n.addScaledVector(d, -this.n.dot(d)).normalize(); }
      if (v.u >= 1) { this.viaje = null; if (this.fase == 3) { this.llegar(); return true; } }
    }
    P.dibujo = Math.max(0, Math.min(2, Math.round(B.num("aguila_dibujo", 0)))); this.cam.fov = w < h ? 58 : 45; this.cam.aspect = w / h; if (!this.viaje && this.fase == 2 && P.listas) this.h = this.lejos; P.mirar(R, this.cam, this.d, this.n, this.h, dt, h);
    this.tapar(Math.max(1 - SU(0, .8 * this.corto, this.t), this.fase == 3 && v ? SU(.8, .99, v.u) : 0)); try { R.clearDepth(); } catch (e) {} B.RM.Render(this.S, this.cam); this.nombrar(w, h); return true;
  }
  private girar(a: number, b: number) { const L = this.n.clone().cross(this.d).normalize(), q = new THREE.Quaternion().setFromAxisAngle(this.n, -a).multiply(new THREE.Quaternion().setFromAxisAngle(L, -b)); this.d.applyQuaternion(q).normalize(); this.n.applyQuaternion(q); this.n.addScaledVector(this.d, -this.n.dot(this.d)).normalize(); }
  /** adentro de la nube: el bosque de verdad, frente al árbol de esa isla */
  private llegar() {
    const B = this.B, o = this.L[this.isla]; this.fase = 4; this.u = 0; this.tapar(1); this.caja.style.display = "none"; if (o && o.A) { B.ir(o); B.pos.x = B.viaje.x; B.pos.z = B.viaje.z; B.viaje = null; B.yaw = Math.atan2(B.pos.x - o.x, B.pos.z - o.z); B.pitch = .22; B.piso = null; } B.botones();
  }
  private nombrar(w: number, h: number) {
    const c = this.cam.position, v = new THREE.Vector3(), ver = this.fase == 2 && this.t > .5 && this.h > .5, r = (this.B.RM.m_Renderer.domElement as HTMLElement).getBoundingClientRect(); this.caja.style.display = ver ? "" : "none"; if (!ver) return;
    this.P.lugares.forEach((p, i) => { const b = this.caja.children[i] as HTMLElement; v.copy(p).multiplyScalar(1.03 + this.P.U.uQ.value[i].x * 1.2); const ve = v.clone().sub(c).normalize().dot(p) < -.12; v.project(this.cam); b.style.display = ve ? "" : "none"; if (ve) b.style.transform = `translate(${r.left + (v.x + 1) / 2 * r.width}px,${r.top + (1 - v.y) / 2 * r.height}px) translate(-50%,-100%)`; });
  }
}
