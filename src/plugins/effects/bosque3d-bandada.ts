import * as THREE from "three"; import { Bandada3 } from "./particlesfractal-bandada3";
/**
 * LA BANDADA DEL BOSQUE (FCA, 2-ene-2027: «alguna especie de pájaro que sea clásico de flocking… bandadas densas»): estorninos sobre los árboles.
 * Es la misma bandada en volumen de Partículas Fractales (particlesfractal-bandada3.ts): cada uno mira a sus vecinos y nada más. Acá sólo se le da un lugar, una luz y un aire.
 *  · el espacio donde vuelan queda quieto sobre el bosque y se corre muy de a poco hacia quien mira: el que se mueve es el grupo, no la caja.
 *  · el grupo busca un punto que pasea; de vez en cuando lo atraviesa un halcón que no se ve, y de ahí salen las ondas y los huecos.
 *  · se puede elegir a UNO e irse con él (bosque3d-sigue.ts). Todos viven en la placa, así que se lo lee a él solo, ocho veces por segundo, y entre lectura y lectura se sabe dónde está porque se sabe a dónde iba. Si se lo maneja, el grupo lo sigue.
 * .cfg: `estorninos` cuántos (0 = no hay) · `estorninos_alto` metros sobre el suelo · `estorninos_talla` cuánto mide cada uno
 */
const ESC = .36, ESPACIO = 210, VOLUMEN = 170;
export class BandadaBosque {
  v: Bandada3 = null; G: THREE.Group = null; private c = new THREE.Vector3(1e9, 0, 0); private t = 0; private col = new THREE.Vector3(); private aire = new THREE.Vector4(0, 0, 0, 0); private luz = { de: new THREE.Vector3(), c: new THREE.Vector3(), cielo: new THREE.Vector3(), real: 1 }; /** con quién se va */ uno: any = null; private lee = 0; private vel = new THREE.Vector3();
  /** los números de la bandada: se pueden mover en vivo */
  p: any = { cuantos: 0, espacio: ESPACIO, volumen: VOLUMEN, cerca: 3.7, lejos: 10, separar: 1.25, alinear: 1.9, juntar: 1, deambula: .7, giro: 1.9, horizontal: .45, lento: 9, rapido: 22, rumbo: [0, 0, .5, 0], mano: [0, 0, 0, 0, 0],
    condicionamiento: 1, enlazar: 0, tramo: 1, nace: 0, muta: 0, codigo: "", semilla: 7, momento: -1, oye: null, late: 0, cuerpo: 1, alpha: 1, veRumbo: 0, veCaracter: 0, vestido: 6, vestidoLargo: 1.2, vestidoAncho: 1, bate: 7, color: [1, 1, 1], roza: 1.4 };
  get hay(): boolean { return !!this.v && !!this.G && this.G.visible; }
  /** cada cuadro. `R` = quien dibuja · `E` = la luz de la escena · `B.pos` = quien mira */
  cuadro(R: any, B: any, E: any, dt: number) {
    const n = Math.round(Math.max(0, Math.min(6000, B.num("estorninos", 0)))), si = n > 0 && !B.plantado && !!B.datos && !B.aguila.llena; if (this.G) this.G.visible = si; if (!si) return;
    if (!this.v) { this.v = new Bandada3(R); this.G = new THREE.Group(); this.G.name = "bandada"; this.G.add(this.v.giro); B.Scene.add(this.G); this.G.scale.setScalar(ESC); }
    const q = this.sobre(B), p = this.p; if (Math.hypot(q.x - this.c.x, q.z - this.c.z) > 90) this.c.copy(q); this.c.lerp(q, 1 - Math.exp(-dt * .03)); this.G.position.copy(this.c);
    p.cuantos = n; p.cuerpo = Math.max(.05, B.num("estorninos_talla", .62)) / ESC / 2.8; this.t += dt; const t = this.t, m = this.v.mundo;
    const M = this.uno && B.sigue.de == this.uno && this.uno.manda, dirige = M && (M.hace += dt) < .6; p.rumbo[2] = dirige ? 2.2 : .5;
    p.rumbo[0] = m.x * .33 * Math.sin(t * .17 + 1.1); p.rumbo[1] = m.y * .2 * Math.sin(t * .29); p.rumbo[3] = m.z * .32 * Math.cos(t * .127);
    { const f = t % 13, k = f < 4 ? Math.sin(f / 4 * Math.PI) : 0, a = Math.floor(t / 13) * 2.4, d = (f - 2) * 16; p.mano[0] = p.rumbo[0] + Math.cos(a) * d; p.mano[1] = p.rumbo[1] + 2; p.mano[2] = p.rumbo[3] + Math.sin(a) * d; p.mano[3] = -k; p.mano[4] = 15; }
    if (dirige) for (const [i, k] of [[0, "x"], [1, "y"], [3, "z"]] as [number, string][]) p.rumbo[i] = Math.max(-(m as any)[k] * .42, Math.min((m as any)[k] * .42, this.uno.l[k] + M.w[k] * 30));
    const vr = R.vr && R.vr.enabled; if (R.vr) R.vr.enabled = false; try { this.v.cuadro(p, Math.min(.1, dt)); } finally { if (R.vr) R.vr.enabled = vr; } this.acompanar(B, dt);
    // casi negros y con brillo verde azulado; cuanto menos realista, más se ven como luz
    const re = Math.max(0, Math.min(1, B.num("realista", 0))), T = B.un.tinte.value, h = E.horizonte.value, a = E.ambiente.value, s = E.sol.col.value, l = E.luna.col.value, tono = (b: number, g: number, x: string, k: string) => ((1 - re) * g + re * b * (a[k] * .9 + s[k] * .55 + l[k] * .7)) * T[x];   // las luces son colores (r, g, b); el tinte, un vector
    this.col.set(tono(.075, .26, "x", "r"), tono(.085, .67, "y", "g"), tono(.1, .74, "z", "b")); this.aire.set(h.r * T.x, h.g * T.y, h.b * T.z, B.un.niebla.value * .1 * re); 
    const L = this.luz, dia = s.r + s.g > l.r + l.g, w = dia ? s : l; L.de.copy((dia ? E.sol : E.luna).dir.value).normalize(); L.c.set(w.r * T.x, w.g * T.y, w.b * T.z); L.cielo.set(a.r * T.x, a.g * T.y, a.b * T.z); L.real = re; this.v.enEscena(p, this.col, this.aire, L); for (const o of this.v.giro.children) (o as any).renderOrder = -15;
  }
  /** dónde está ahora el que se eligió */
  private acompanar(B: any, dt: number) {
    const u = this.uno; if (!u) return; if (B.sigue.de != u && u.visto) { this.uno = null; return; } u.visto = u.visto || B.sigue.de == u; this.lee -= dt; u.l.addScaledVector(this.vel, dt);
    if (this.lee <= 0) { this.lee = .125; const a = this.v.uno(u.i), e = u.o.position.copy(u.l).sub(this.P.set(a[0], a[1], a[2])); u.l.addScaledVector(e, -.5); this.vel.set(a[4], a[5], a[6]).multiplyScalar(a[3]); u.rumbo = Math.atan2(a[4], a[6]); }
    u.o.position.copy(u.l).multiplyScalar(ESC).add(this.G.position); u.o.rotation.y = u.rumbo;
  }
  private P = new THREE.Vector3();
  /** cuál hay en esa dirección, a menos de `tol` radianes. Los lee a todos: una vez, al tocar */
  senalado(de: any, hacia: any, tol: number): any {
    if (!this.hay) return null; const T = this.v.leer(), v = new THREE.Vector3(), talla = this.p.cuerpo * ESC * 1.4; let g = 1e9, q = -1; for (let i = 0; i < T.length; i++) { v.set(T[i][0], T[i][1], T[i][2]).multiplyScalar(ESC).add(this.G.position).sub(de); const l = v.length(), a = v.angleTo(hacia); if (l > 1 && a < tol + talla / l && a * (1 + l * .02) < g) { g = a * (1 + l * .02); q = i; } }   // entre dos casi alineados, el de más cerca
    if (q < 0) return null; if (this.uno && this.uno.i == q) return this.uno; const a = T[q]; this.vel.set(a[4], a[5], a[6]).multiplyScalar(a[3]); this.lee = 0; const l = new THREE.Vector3(a[0], a[1], a[2]), r = Math.atan2(a[4], a[6]); return { e: "estornino", i: q, l, rumbo: r, visto: false, manda: null, o: { visible: true, position: l.clone().multiplyScalar(ESC).add(this.G.position), rotation: { y: r } } };
  }
  private sobre(B: any): THREE.Vector3 { const q = B.sigue && B.sigue.va ? B.sigue.medio : B.pos; return new THREE.Vector3(q.x, B.alto(q.x, q.z) + B.num("estorninos_alto", 13), q.z); }
}
