import * as THREE from "three";
import { Capa } from "./bosque3d-capa"; import { Campo } from "./bosque3d-campo";
import { rotulo } from "./bosque3d-rotulo"; import { Geografia } from "./bosque3d-geografia";
import { Planeta } from "./planeta-geodesico"; import { alrededorDe, costas, lugarDe } from "./planeta-costas";
/**
 * DEL BOSQUE AL PLANETA, SIN SALTO (FCA 27-dic-2026: «que siempre pueda ser gradual… en función de la altura, entrás más en modalidad planeta»; «no había saltos entre una zona y la otra»).
 * El planeta está DEBAJO del bosque, en el mismo espacio: la isla que se ve al subir es la del árbol que se tenía al lado. No hay dos escenas ni dos modos: hay una altura (bosque3d-vuelo.ts) y de ella sale todo.
 *  · hasta 40 m, el bosque · desde ahí aparece DEBAJO la tierra que lo sostiene, y conviven con el mismo dibujo (`realista` 0 = curvas de nivel los dos) (FCA #218) · entre 100 y 128 m el bosque queda chico y la isla lo cubre · más arriba, el planeta entero, con una isla por proyecto y el cielo de verdad alrededor.
 * Avanzar es siempre lo mismo: arriba, donde el planeta entra entero en la vista, avanzar ES hacerlo girar. Se baja sobre la isla que se tenga debajo, al lado de su árbol.
 * Mientras se sube, el planeta se corre de abajo hacia adelante, para no tener que mirarse los pies. `tierra` 1 = el planeta es la Tierra, con sus costas y montañas, el norte adonde está el norte del cielo y el día y la noche de esa hora (FCA #208); cada proyecto es una luz, alrededor de `latitud` y `longitud` mientras no tenga su lugar. 0 = una isla por proyecto. `aguila` 1 en el .cfg lo prende; 0 (por defecto) = no existe: no crea ni calcula nada.
 */
const SU = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, MAX = 24, OTROS = 8, RP = 110, DESDE = 40, HASTA = 62, CUBRE = 100, TAPA = 128, SUELO = 1.12, Y = new THREE.Vector3(0, 1, 0);
/** cuánto baja el suelo a `r` metros del centro del bosque, por la curva del planeta. La misma cuenta que comba() en particlesfractalgpu.ts y alB() en planeta-geodesico.ts */
export const comba = (r: number) => { const k = Math.min(.9, r / RP); return (1 - Math.sqrt(1 - k * k)) * RP * SU(9, 26, r); };
export class Aguila {
  P: Planeta = null; private B: any; private L: any[] = []; private grupo: any = null; private nombres: any[] = []; private caja: HTMLElement = null; private claveI = ""; private hay = false; private zona = false; private ocultos: any[] = []; private listo = 0;
  /** cuánto planeta se ve debajo, de 0 a 1 */ k = 0; /** cuánto cubre al bosque, de 0 a 1 */ tapa = 0; /** a qué isla apunta cada mano */ ap = [-1, -1]; destino = -1; movido = false;
  private q = new THREE.Quaternion(); private T = new THREE.Quaternion(); private c = new THREE.Vector3(); private R = 1; private puesto = false; private rumbo = 0; private antes = 0;
  /** EL RELIEVE ES EL PLANETA (FCA 28-dic, #223): el bosque está apoyado en un punto de la esfera y ahí se queda; quien vuela se mueve sobre los dos a la vez. `base` = dónde se apoya, en el bosque · `su` = a cuántos radios está el suelo ahí */
  private base = new THREE.Vector3(); private su = SUELO; private lee = 0;
  constructor(B: any) { this.B = B; }
  get puede(): boolean { return this.B.num("aguila", 0) > .5; }
  /** el planeta tapa todo: el bosque no hace falta dibujarlo */
  get llena(): boolean { return this.tapa >= 1; }
  /** ¿cambió el .cfg, o se cruzó de una zona a la otra? Entonces los botones se rehacen */
  mira(): boolean { const h = this.puede, z = this.B.vuela.lejos, c = h != this.hay || z != this.zona; this.hay = h; this.zona = z; return c; }

  // ---------------------------------------------------------------- lo que se prepara con la tapa de carga puesta: una cosa por cuadro
  private prep = 0; private costa = { value: 0 }; private esperas = 0; private norte = new THREE.Quaternion(); private visto: boolean[] = [];
  get tierra(): boolean { return this.B.num("tierra", 0) > .5; }
  /** lo que se dibuja recién al subir: las nubes desde arriba y las líneas del campo. Para tener sus programas compilados al entrar */
  static previos(): any[] { const c: any = new Capa(), L = [Campo.material()]; c.malla.geometry.dispose(); L.push(c.malla.material); if (c.niebla && c.niebla.material != c.malla.material) L.push(c.niebla.material); return L; }
  preparado(R: any): boolean {
    const B = this.B; if (this.prep > 4 || !this.puede) return true; if (this.tierra && this.prep == 0 && !this.costa.value && this.esperas++ < 60) { costas(this.costa); return false; } const n = this.prep++;
    try {
      if (n == 0) this.islas(); else if (n == 1) { this.P.cuadro(this.P.lugares.length ? this.P.lugares[0].clone().multiplyScalar(2.8) : new THREE.Vector3(0, 0, 3), .0015, 1.8, 1, 0); this.mostrar(true); this.grupo.scale.setScalar(1e-4); this.grupo.position.set(0, -50, 0); for (const e of this.nombres) { e.visible = true; e.scale.set(1e-4, 1e-4, 1); e.position.set(0, -50, 0); } }
      else if (n == 4) { if (!this.puesto) this.mostrar(false); }
    } catch (e) { this.prep = 9; if (this.grupo) this.mostrar(false); console.error("planeta:", e); }
    return this.prep > 4;
  }
  private mostrar(si: boolean) { const S = this.B.Scene, G = [this.grupo, ...this.nombres]; for (const x of G) if (si && x.parent != S) S.add(x); else if (!si && x.parent) x.parent.remove(x); if (!si) { this.geo.sacar(); if (this.caja) this.caja.style.display = "none"; } }
  private islas() {
    const L = this.B.todos.slice().sort((a: any, b: any) => b.d.piezas.length - a.d.piezas.length).slice(0, MAX), m = Math.max(1, ...L.map((o: any) => o.d.piezas.length)), s = Math.max(1, ...L.map((o: any) => (o.d.senales || []).length)), I = L.map((o: any) => ({ alto: o.d.piezas.length / m, color: (o.d.senales || []).length / s }));
    // OTROS BOSQUES DEL PLANETA (FCA #274: el valle de Meli «me gustaría tenerlo reincorporado… en América Latina debería haber los bosques»): los manda el servidor en `otros`, a quien puede verlos. Son un lugar más; al elegirlo se vuela hasta ahí y se cambia de bosque (cruzar)
    const ot = (this.B.datos && this.B.datos.otros || []).filter((x: any) => x && x.datos && x.nombre).slice(0, OTROS); for (const x of ot) { L.push({ d: { nombre: x.nombre, detalle: x.detalle || "", piezas: [], senales: [], lugar: x.lugar || this.dejado[x.datos] || null }, pasa: x.datos }); I.push({ alto: .35, color: 0 }); }
    this.L = L; const ti = this.tierra, g = Math.PI / 180, la = this.B.num("latitud", -34.6), lo = this.B.num("longitud", -58.4); this.norte.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (la - 90) * g).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -lo * g)); const D = ti ? this.lugaresDe(L, la, lo) : null, c = JSON.stringify([ti && [la, lo, this.costa.value, L.map((o: any) => o.d.lugar)], I, L.map((o: any) => o.d.nombre + o.d.piezas.length)]); if (this.P && c == this.claveI) return; this.claveI = c;
    const nP = ti ? MAX + OTROS : L.length; while (I.length < nP) { I.push({ alto: 0, color: 0, nada: true } as any); if (D) D.push(new THREE.Vector3(0, 1, 0)); }   // en la Tierra siempre los mismos lugares, aunque sobren: si no, cambiar de bosque era armar otro planeta
    if (this.P && this.P.islas.length != nP) { this.mostrar(false); this.P.soltar(); this.P = null; } if (!this.P) { const P = this.P = new Planeta(I, 130000); P.tope = 24000; P.ms = 2; this.grupo = P.grupo; P.fundir(0); } this.P.tipo = ti ? 1 : 0; this.P.setIslas(I, D); this.P.lugares = this.P.lugares.slice(0, L.length);
    for (const n of this.nombres) { if (n.parent) n.parent.remove(n); n.material.map.dispose(); n.material.dispose(); } this.nombres = L.map((o: any) => this.letrero(o.d.nombre, this.cuantas(o))); this.aca = -1; this.acaT = ""; this.botonera();
  }
  /** dónde va cada uno: en su lugar; si dos comparten ciudad, al lado; el que no dijo dónde, alrededor de (la, lo) */
  private lugaresDe(L: any[], la: number, lo: number): any[] {
    const R: any[] = [], lejos = (v: any, g: number) => R.every((p) => !p || p.angleTo(v) > g * Math.PI / 180), pon = (lat: number, lon: number, g: number) => { const C = alrededorDe(lat, lon, 80, g); return C.find((v) => lejos(v, g * .8)) || C[0]; };
    L.forEach((o, i) => { const l = o.d.lugar; R[i] = l && isFinite(l.lat) && isFinite(l.lon) ? (lejos(lugarDe(l.lat, l.lon), 1.2) ? lugarDe(l.lat, l.lon) : pon(l.lat, l.lon, 1.7)) : null; }); L.forEach((o, i) => { if (!R[i]) R[i] = pon(la, lo, 8); }); return R;
  }
  private cuantas(o: any): string { if (o.pasa) return o.d.detalle; const n = o.d.piezas.length; return n == 1 ? "1 obra" : n + " obras"; }
  /** los nombres de continentes y océanos */ private geo = new Geografia(); private aca = -1; private acaT = "";
  /** DÓNDE ESTÁ UNO (FCA #274): el lugar que se tiene debajo lo dice en su cartel; si queda lejos, dice que es adonde se baja. */
  private ubicar() {
    const j = this.debajo(), cerca = this.P.lugares[j].clone().applyQuaternion(this.q).angleTo(this.aqui(0, 0)) < .16, t = this.sale == 2 || this.destino >= 0 ? "" : cerca ? "Estás acá" : "Si bajás, es acá"; if (j == this.aca && t == this.acaT) return; const viejo = this.aca; this.aca = j; this.acaT = t;
    for (const i of [viejo, j]) { const o = this.L[i], n = this.nombres[i]; if (!o || !n) continue; const x = i == j && t ? t : this.cuantas(o), m = this.letrero(o.d.nombre, x, i == j && !!t), b = this.caja.children[i] as HTMLElement; n.material.map.dispose(); n.material.map = m.material.map; n.material.needsUpdate = true; n.userData.ar = m.userData.ar; m.material.dispose(); if (b) { b.lastElementChild.textContent = x; b.style.boxShadow = i == j && t ? "0 0 0 2px #8ff0dc" : ""; } }
  }
  private letrero(a: string, b: string, aca = false): any {   // `aca` = es donde está uno: borde y segunda línea en verde agua, y más grande
    const c = document.createElement("canvas"), g = c.getContext("2d"), F = "600 44px system-ui,sans-serif", G = (aca ? "600 42px" : "400 34px") + " system-ui,sans-serif"; g.font = F; const w = g.measureText(a).width; g.font = G; c.width = Math.ceil(Math.max(w, g.measureText(b).width)) + 48; c.height = 122;
    g.fillStyle = "rgba(5,10,16,.72)"; const r = 22, W = c.width, H = c.height; g.beginPath(); g.moveTo(r, 0); g.arcTo(W, 0, W, H, r); g.arcTo(W, H, 0, H, r); g.arcTo(0, H, 0, 0, r); g.arcTo(0, 0, W, 0, r); g.fill(); if (aca) { g.strokeStyle = "#8ff0dc"; g.lineWidth = 7; g.stroke(); } g.textAlign = "center"; g.fillStyle = "#f1fbf8"; g.font = F; g.fillText(a, W / 2, 54); g.font = G; if (aca) g.fillStyle = "#8ff0dc"; g.fillText(b, W / 2, 100);
    const t = rotulo(c), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); s.userData.ar = W / H; s.renderOrder = 19.8; s.visible = false; s.name = "isla"; return s;
  }
  /** en pantalla los nombres son botones de verdad: se llega con el teclado */
  private botonera() {
    if (!this.caja) { this.caja = document.createElement("div"); this.caja.id = "bosque3d-islas"; this.caja.style.cssText = "position:fixed;inset:0;z-index:38;pointer-events:none;overflow:hidden;display:none"; document.body.appendChild(this.caja); } this.caja.innerHTML = "";
    this.L.forEach((o, i) => { const b = document.createElement("button"), s = document.createElement("span"); b.style.cssText = "position:absolute;left:0;top:0;border:0;border-radius:10px;background:rgba(5,10,16,.62);color:#f1fbf8;font:600 15px/1.25 system-ui,sans-serif;padding:6px 12px;min-height:44px;white-space:nowrap;cursor:pointer;pointer-events:auto"; b.textContent = o.d.nombre; s.style.cssText = "display:block;font-weight:400;font-size:13px"; s.textContent = this.cuantas(o); b.appendChild(s); b.onclick = () => this.ir(i); this.caja.appendChild(b); });
  }

  // ---------------------------------------------------------------- moverse
  /** EL BOSQUE NO TIENE PARED (FCA #270: «poder navegar todo el planeta en modo águila»). A 34 m del centro, volando a cualquier altura, se sale: el planeta tapa al bosque y desde ahí gira debajo.
   *  0 = en el bosque · 1 = afuera · 2 = volviendo a la isla `llega`: primero se acerca y toma la inclinación del bosque, y recién entonces se cambia uno por otro. Nada salta: todo gira alrededor de quien vuela */
  sale = 0; private fuera = 0; private llega = -1; private hace = 0;
  salir(): boolean { if (!this.puede || !this.puesto || !this.unico || this.lee < 1 || !this.P.listoSuelo) return false; if (!this.sale) { this.sale = 1; this.hace = 0; } return true; }
  /** hay que esperar arriba: todavía no se llegó a la isla */
  get trayendo(): boolean { return this.sale == 2; }
  /** el centro del planeta, visto desde quien vuela, pasa a estar en (x, z) metros: gira todo alrededor de la cámara */
  private inclinar(x: number, z: number, k: number, tope = 9): number {
    const B = this.B, ojo = B.cam.position, h = RP * this.su + ojo.y - this.base.y, a = new THREE.Vector3(this.base.x - ojo.x, -h, this.base.z - ojo.z), l = a.length(), b = new THREE.Vector3(x, -Math.sqrt(Math.max(1, l * l - x * x - z * z)), z), f = a.angleTo(b); if (f < 1e-5) return 0; k = Math.min(k, tope / RP / f);
    const g = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize()), r = new THREE.Quaternion().slerp(g, k); a.applyQuaternion(r); this.q.premultiply(r).normalize(); this.base.set(ojo.x + a.x, ojo.y + RP * this.su + a.y, ojo.z + a.z); return f * (1 - k);
  }
  /** dónde queda parado en el bosque quien vuelve por la isla `i`: a 7 m de su árbol, del lado del que viene */
  private parada(i: number): number[] {
    if (this.deOtro) { const k = this.rumbo.toFixed(2) + " " + this.L.reduce((n, o) => n + (o.A ? 1 + (o.A.vasto || 0) + o.A.alto : 0), 0).toFixed(1); if (this.deOtro.k != k) this.deOtro = { k, p: this.B.entradaDesde(this.rumbo) }; return this.deOtro.p; }
    const o = this.L[i], s = Math.sin(this.rumbo), c = Math.cos(this.rumbo); let d = 7; while (d > 3 && Math.hypot(o.x + s * d, o.z + c * d) > 32) d -= .5; return [o.x + s * d, o.z + c * d]; }
  private afuera(dt: number, al: number) {
    const B = this.B, ojo = B.cam.position; this.hace += dt; if (!this.sale) { this.fuera = Math.max(0, this.fuera - dt / .8); if (this.llena && this.movido) { this.sale = 1; this.fuera = 1; } return; }
    this.fuera = Math.min(1, this.fuera + dt / .7); if (!this.llena) return; this.movido = true; const i = this.destino >= 0 ? this.destino : this.debajo(), v = this.P.lugares[i].clone().applyQuaternion(this.q), cerca = v.angleTo(this.aqui(0, 0)) * RP;
    if (this.sale == 1) { if (!B.vuela.va || this.destino >= 0 || al < 9 && cerca < 26 && this.hace > 2 && !this.L[i].pasa) { this.sale = 2; this.llega = i; this.hace = 0; } else { this.inclinar(0, 0, 1 - Math.exp(-dt * 1.6)); return; } }
    if (this.destino >= 0) this.llega = this.destino; const o = this.L[this.llega], pi = B.escena.entorno.piso; if (o && o.pasa) { this.cruzar(dt, o, al); return; } if (this.nuevo && o && !o.A) return; this.nuevo = false; if (!o || !o.A || !pi) { this.sale = 1; return; } const p0 = pi.grupo.getWorldPosition(new THREE.Vector3()), P = this.parada(this.llega), k = 1 - Math.exp(-dt * Math.min(4, 1.2 + this.hace)), tope = (6 + .9 * al) * dt * Math.min(1, this.hace / 1.2) /* metros por cuadro: arranca de a poco y va más rápido cuanto más alto */, f = this.inclinar(p0.x - P[0], p0.z - P[1], k, tope);
    // la isla, adonde va a estar su árbol: medida desde el centro del planeta
    const w = this.P.lugares[this.llega].clone().applyQuaternion(this.q), d = new THREE.Vector3(o.x - P[0] + ojo.x - this.base.x, RP * this.su, o.z - P[1] + ojo.z - this.base.z).normalize(), e = w.angleTo(d), g = new THREE.Quaternion().setFromUnitVectors(w, d); this.q.premultiply(new THREE.Quaternion().slerp(g, Math.min(1, Math.max(k, .15 * dt / Math.max(1e-4, e)), tope / RP / Math.max(1e-6, e)))).normalize();
    if (f < .004 && e < .004 && al <= 30) this.muda = { x: P[0] - ojo.x, z: P[1] - ojo.z, p0 };
  }
  /** se está llegando a otro bosque: se entra por su entrada, no al pie de un árbol */ private deOtro: any = null;
  /** dónde quedó cada bosque del que se salió, para volver */
  private dejado: any = {}; private cruza: any = null; /** el bosque de acá abajo recién llegó y se está plantando */ private nuevo = false;
  /** VOLANDO A OTRO BOSQUE: el planeta gira hasta que ese lugar queda debajo, mientras sus datos bajan. Con las dos cosas listas se cambia el bosque, que desde acá arriba no se ve, y se baja como a cualquier isla */
  private cruzar(dt: number, o: any, al: number) {
    const B = this.B, u = o.pasa; if (!this.cruza || this.cruza.u != u) { const c: any = this.cruza = { u, j: null, mal: false }; B.traerBosque(u).then((j: any) => { c.j = j; }, () => { c.mal = true; }); this.decir("Volando a " + o.d.nombre, 4000); }
    if (this.cruza.mal) { this.cruza = null; this.sale = 1; this.hace = 0; this.destino = -1; if (!B.vuela.va) B.vuela.poner(true, Math.max(12, al)); this.decir("No se pudo abrir " + o.d.nombre, 5000); return; }
    const v = this.P.lugares[this.llega].clone().applyQuaternion(this.q), d = this.aqui(0, 0), e = v.angleTo(d), g = new THREE.Quaternion().setFromUnitVectors(v, d), t = (12 + .9 * al) * dt * Math.min(1, this.hace / 1.2) / RP; if (e > 1e-4) this.q.premultiply(new THREE.Quaternion().slerp(g, Math.min(1, 1 - Math.exp(-dt * 1.6), t / e))).normalize();
    this.cruza.ya = e <= .05 && !!this.cruza.j;
  }
  /** el cambio en sí, ANTES de empezar un cuadro: nadie llega a ver árboles sin armar */
  cambiar() {
    if (!this.cruza || !this.cruza.ya) return; const B = this.B, u = this.cruza.u, v = new THREE.Vector3(), d = this.aqui(0, 0), j = this.cruza.j, de = B.datosUrl, w = Y.clone().applyQuaternion(this.q0.clone().inverse()), G = 180 / Math.PI; this.cruza = null; this.dejado[de] = { lat: Math.asin(Math.max(-1, Math.min(1, w.y))) * G, lon: Math.atan2(w.x, w.z) * G };
    B.cambiarBosque(u, j); this.deOtro = {}; this.destino = -1; this.islas(); this.mostrar(true); this.nuevo = true; let m = -2, i = 0; this.P.lugares.forEach((p, k) => { const y = this.L[k].pasa ? -2 : v.copy(p).applyQuaternion(this.q).dot(d); if (y > m) { m = y; i = k; } }); this.llega = i; this.hace = 0; this.sale = 2; this.otra = -1; this.visto = []; B.vuela.bajar(); B.botones();
  }
  private decir(t: string, ms: number) { const vr = (window as any).moSalidaVR; if (this.B.enVR && vr) this.B.adentro.decir(t, ms); }
  /** estar en otro lado del bosque se resuelve ANTES de ubicar la cámara: a mitad de un cuadro, en el casco, ese cuadro se dibuja desde el lugar viejo (se ve un destello) y al final la posición se pierde */
  private muda: any = null;
  mudar() { const m = this.muda; if (!m) return; this.muda = null; this.deOtro = null; if (!this.puesto) return; const B = this.B; B.pos.x += m.x; B.pos.z += m.z; B.viaje = B.vuelo = null; this.piso0(); if (m.p0) { this.base.copy(m.p0); this.sale = 0; } this.movido = false; this.destino = -1; }
  private piso0() { this.B.piso = null; }
  /** bajar hasta el árbol de esa isla */
  ir(i: number) { if (i < 0 || !this.L[i]) return; this.deOtro = null; this.destino = i; this.movido = true; if (this.L[i].pasa) { this.sale = 2; this.llega = i; this.hace = 0; this.fuera = 1; } else this.B.vuela.bajar(); this.B.botones(); }
  /** el árbol `o` del bosque, si tiene isla */
  irA(o: any) { this.ir(this.L.indexOf(o)); }
  /** se avanzó (x, z) metros: la tierra pasa por debajo */
  mover(x: number, z: number) { if (!this.puesto || !(x || z) || !this.llena) return; if (this.llena) { this.movido = true; this.destino = -1; } this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), x / RP)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -z / RP)).normalize(); }
  /** el mundo da vuelta alrededor de quien vuela: `a` positivo = lo que se ve se corre a la izquierda, igual que al girar la cabeza a la derecha (FCA #274: iba al revés que en el bosque, y alrededor del bosque) */
  girar(a: number) { if (!this.puesto || !a) return; const r = new THREE.Quaternion().setFromAxisAngle(Y, a), o = this.B.cam.position, x = this.base.x - o.x, z = this.base.z - o.z, c = Math.cos(a), s = Math.sin(a); this.q.premultiply(r).normalize(); this.base.x = o.x + x * c + z * s; this.base.z = o.z + z * c - x * s; this.movido = true; }
  /** la isla que se tiene debajo */
  private debajo(): number { let m = -2, i = 0; const v = new THREE.Vector3(), u = this.aqui(0, 0); this.P.lugares.forEach((p, j) => { const y = v.copy(p).applyQuaternion(this.q).dot(u); if (y > m) { m = y; i = j; } }); return i; }
  /** cómo está puesto el planeta, para volver a la misma vista (bosque3d-vistas.ts) */
  foto(): any { return this.puesto ? { q: this.q.toArray(), r: this.rumbo, su: this.su, m: this.movido } : null; }
  nombre(): string { const o = this.llena && this.P ? this.L[this.debajo()] : null; return o ? o.d.nombre : ""; }
  trae: any = null; private capa: Capa = null; private iman: Campo = null;
  /** a cuántos metros sobre el bosque se atraviesan las nubes */
  get nubesAlto(): number { return Math.max(42, Math.min(60, this.B.num("nubes_alto", 46))); }
  /** gira para que la isla `i` quede a (x, z) metros de quien mira */
  private aqui(x: number, z: number): any { const o = this.B.cam.position; return new THREE.Vector3((o.x - this.base.x + x) / RP, this.su, (o.z - this.base.z + z) / RP).normalize(); }   // en qué dirección, desde el centro, queda lo que está a (x, z) metros de quien mira
  private poner(i: number, x: number, z: number, cuanto = 1) { const v = this.P.lugares[i].clone().applyQuaternion(this.q), d = this.aqui(x, z), g = new THREE.Quaternion().setFromUnitVectors(v, d); this.q.premultiply(cuanto < 1 ? new THREE.Quaternion().slerp(g, cuanto) : g).normalize(); }
  /** el bosque vuelve a verse: la persona está sobre el árbol de la isla que tiene debajo */
  private aterrizar() {
    if (!this.movido) return; const B = this.B, i = this.destino >= 0 ? this.destino : this.debajo(), o = this.L[i], v = this.P.lugares[i].clone().applyQuaternion(this.q), ojo = B.cam.position; if (!o || !o.A) return; const u = this.su * RP / Math.max(.2, v.y); let x = v.x * u + this.base.x - ojo.x, z = v.z * u + this.base.z - ojo.z; const l = Math.hypot(x, z), t = 9; if (l > t) { x *= t / l; z *= t / l; }
    this.muda = { x: o.x - x - ojo.x, z: o.z - z - ojo.z }; this.poner(i, x, z); this.movido = false; this.destino = -1;
  }

  // ---------------------------------------------------------------- cada cuadro, con la cabeza ya puesta. `px` = cuánto mide un punto de la imagen a un metro
  cuadro(dt: number, px: number, vr: any, w: number, h: number) {
    const B = this.B, al = B.vuela.alza, ojo = B.cam.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion), baja = al < this.antes - 1e-4; this.antes = al; this.ap = [-1, -1];
    const uno = this.unico; if ((al < DESDE - 14 && !uno) || !this.puede || !B.todos.length) { if (this.puesto) this.soltar(); this.trae = null; return; }
    if (!this.puesto) {
      const pi = B.escena.entorno.piso; if (pi) pi.grupo.getWorldPosition(this.base); else this.base.copy(ojo); this.su = SUELO; this.lee = 0; this.islas(); this.mostrar(true); this.puesto = true; this.movido = false; this.destino = -1; this.listo = 0; this.P.listas = 0; let m = 1e9, i0 = 0; this.L.forEach((o, i) => { const l = Math.hypot(o.x - ojo.x, o.z - ojo.z); if (l < m) { m = l; i0 = i; } }); if (this.tierra) this.q.copy(this.norte); else this.q.set(0, 0, 0, 1); this.poner(i0, this.L[i0].x - ojo.x, this.L[i0].z - ojo.z);
    }
    if (this.trae) { const t = this.trae; this.trae = null; if (Array.isArray(t.q) && t.q.length == 4) { this.q.fromArray(t.q).normalize(); this.rumbo = +t.r || 0; this.su = Math.max(.9, Math.min(1.4, +t.su || 1)); this.movido = !!t.m; this.destino = -1; this.lee = 1; this.antes = al; } } else if (al < DESDE + 6) this.rumbo = Math.atan2(-d.x, -d.z);   // hacia dónde mira cuando el planeta empieza a verse: por ahí se corre
    if (!this.sale && baja && al < 232 && this.movido && this.llena) { const i = this.destino >= 0 ? this.destino : this.debajo(); this.poner(i, -Math.sin(this.rumbo) * 5, -Math.cos(this.rumbo) * 5, 1 - Math.exp(-dt * (this.destino >= 0 ? 5 : 3.5))); }   // la bajada lleva a la isla: queda adelante de quien mira
    if (uno) this.afuera(dt, al); else this.sale = this.fuera = 0;
    if (this.lee < 1 && (!this.tierra || this.costa.value > .5)) { this.lee = 1; this.P.U.uTipo.value = this.P.tipo; this.P.U.uBo.value.x = 0; const h = this.P.suelo(B.RM.m_Renderer, new THREE.Vector3(0, 1, 0).applyQuaternion(this.q.clone().inverse())); if (h > .9 && h < 1.4) this.su = h; }   // una sola vez por subida, cuando el planeta todavía no se ve
    const P = this.P, antes = this.tapa; if (P.listas) this.listo = Math.min(1, this.listo + dt * 2.5); this.sube = SU(DESDE, HASTA, al); this.marcar(uno); const es = uno && P.listoSuelo; this.k = es ? 1 : Math.min(this.listo, this.sube); this.tapa = this.k < 1 ? 0 : Math.max(SU(CUBRE, TAPA, al), SU(0, 1, this.fuera)); const cu = this.cubre = this.conserva && this.k >= 1 ? SU(CUBRE, TAPA, al) : this.tapa; { const pi = B.escena.entorno.piso; if (pi) { pi.esfera = es && P.dibujo == 0; P.bosque(pi, es && cu < 1); } P.aire = es ? SU(8, HASTA, al) : 1; } if (!this.sale && antes >= 1 && this.tapa < 1 && baja) this.aterrizar();
    // dónde está: abajo y, cuanto más alto, más adelante
    const incl = (vr ? 1.15 : .95) * SU(TAPA, 205, al), D = RP * this.su + (uno ? Math.max(-RP * .6, ojo.y - this.base.y) /* negativo cuando se camina lejos: se baja por la curva del planeta. Con tope en 0 se hundía el planeta y los árboles quedaban flotando (FCA #259) */ : al), f = vr || (uno && al < TAPA) ? 1 : Math.min(1, 60 / D); this.T.setFromAxisAngle(new THREE.Vector3(Math.cos(this.rumbo), 0, -Math.sin(this.rumbo)), incl); const arriba = Y.clone().applyQuaternion(this.T), O = this.T.clone().multiply(this.q), s = this.R = RP * f, G = this.grupo;
    this.c.set(this.base.x - ojo.x, 0, this.base.z - ojo.z).applyQuaternion(this.T).multiplyScalar(f).add(ojo).addScaledVector(arriba, -D * f); G.position.copy(this.c); G.quaternion.copy(O); G.scale.setScalar(s); G.updateMatrixWorld(true); const inv = O.clone().inverse(), o = ojo.clone().sub(this.c).divideScalar(s).applyQuaternion(inv);
    if (B.cielo) { const g = B.cielo.malla.quaternion.set(0, 0, 0, 1); if (this.tierra) g.slerp(O.clone().multiply(this.norte.clone().inverse()), SU(66, 150, al)); }   // el cielo gira con la Tierra: el sol que se ve es el que la ilumina
    P.dibujo = Math.max(0, Math.min(2, Math.round(B.num("malla", 0) > .5 ? 1 : B.num("aguila_dibujo", 0)))); P.U.uPunto.value = 3; const E = B.escena.entorno, so = E.sol.dir.value; const sol = this.tierra && B.cielo && B.cielo.ahora ? B.cielo.ahora.sol : null; if (sol) P.U.uSol.value.fromArray(sol).applyQuaternion(B.cielo.malla.quaternion); else P.U.uSol.value.copy(so); P.U.uSol.value.applyQuaternion(inv).normalize();   // siempre el sol que se ve: volando bajo, el del lugar del que se salió (FCA #270: abajo se hacía de noche con el cielo de día); desde el espacio, el de verdad
    P.cuadro(o, px * (vr ? 1.6 : 1), Math.max(.05, al / RP), this.su, B.un.t.value, B.cam.getWorldDirection(new THREE.Vector3()).applyQuaternion(G.quaternion.clone().inverse())); P.debajo(this.k, cu, uno && this.k >= 1 && cu <= 0); if (P.encima) P.encima.renderOrder = this.conserva ? -17.5 : 19; /* lo que cubre es el suelo; los árboles siguen encima */ this.apoyar(dt); this.vestir(o); { const ca = this.tierra ? Math.max(0, Math.min(1.5, B.num("campo", .8))) * SU(TAPA, 200, al) * this.k : 0; if (ca > 0 || this.iman) (this.iman = this.iman || new Campo()).cuadro(G, P.U.uSol.value, ca, B.un.t.value); } if (B.cielo) { if (!this.capa) this.capa = new Capa(); { const u = o.clone().normalize().applyQuaternion(this.T.clone().inverse().multiply(G.quaternion)); this.eje.set(0, 0, 0, 1).slerp(new THREE.Quaternion().setFromUnitVectors(Y, u), this.sube); } this.capa.cuadro(B.Scene, G, this.k > .01 ? al : 0, this.nubesAlto, RP, this.su, o, P.U.uSol.value, B.cielo.uniformes, this.cenit, B.cielo.volumen, B.cielo.manto.hc); }
    if (vr && this.tapa > .5) vr.nota = "planeta"; this.rotular(vr, w, h, O, al, dt);
  }
  /** con qué se dibuja el planeta: lo mismo que el piso del bosque, y sin repetir el pedazo que el bosque ya dibuja */
  private vestir(ojo: any) {
    const B = this.B, U = this.P.U, s = B.escena.entorno.piso, G = s && s.grupo; U.uRe.value = Math.max(0, Math.min(1, B.num("realista", 0))); B.escena.entorno.funde.value = this.k; if (B.escena.entorno.despeja) B.escena.entorno.despeja.value = this.sube; if (B.escena.entorno.comba) B.escena.entorno.comba.value = B.combado ? 1 / RP : this.k / (RP * this.su); { const h = B.escena.entorno.horizonte, v = h && h.value; U.uBru.value = this.unico ? B.escena.entorno.niebla.value * (1 - this.sube) * U.uRe.value : 0; U.uLuces.value = this.unico ? this.sube : 1; if (v) { if (v.r !== undefined) U.uHori.value.set(v.r, v.g, v.b); else U.uHori.value.copy(v); } } U.uVerde.value = this.cubre >= 1 ? 0 : 1 - this.cubre; if (!s) { U.uClaro.value.w = 0; return; }
    U.uCurva.value.set(s.U.uColor.value.r, s.U.uColor.value.g, s.U.uColor.value.b); U.uOrg.value = s.U.uOrg.value; U.uCada.value = Math.max(.35, s.U.uCada.value) / RP;
    const q = this.grupo.quaternion.clone().inverse(), v = new THREE.Vector3(); G.getWorldPosition(v); v.sub(B.cam.position).divideScalar(RP).applyQuaternion(q).add(ojo).normalize(); if (this.llena && this.conserva) v.copy(Y).applyQuaternion(this.q0.clone().inverse()); U.uClaro.value.set(v.x, v.y, v.z, this.cubre >= 1 ? 0 : s.U.uAncho.value / 2 / RP);   // en radios, desde el centro del planeta
  }
  private rotular(vr: any, w: number, h: number, O: any, al: number, dt: number) {
    const ojo = this.B.cam.position, ver = SU(108, 132, al) * this.k, v = new THREE.Vector3(), e0 = ojo.clone().sub(this.c).normalize(), sitio: any[] = [], borde: boolean[] = []; this.caja.style.display = !vr && ver > .5 ? "" : "none"; const r = vr ? null : (this.B.RM.m_Renderer.domElement as HTMLElement).getBoundingClientRect();
    this.P.lugares.forEach((p, i) => { v.copy(p).applyQuaternion(O); let de = e0.dot(v); if (this.L[i].pasa && de < .44) { /* otro bosque del otro lado: se lo nombra en el borde del planeta, hacia donde está; siempre hay por dónde volver */ v.addScaledVector(e0, -de); if (v.lengthSq() < 1e-4) v.copy(Y).addScaledVector(e0, -e0.y); v.normalize().multiplyScalar(.898).addScaledVector(e0, .44); de = .44; borde[i] = true; } const si = ver > .02 && de > .42; v.multiplyScalar(this.R * (1.05 + this.P.U.uQ.value[i].x * 1.1)).add(this.c); sitio.push(si ? v.clone() : null); });
    if (this.tierra) {   // en la Tierra están cerca unos de otros: se escribe primero el que tiene más obras, y los demás a medida que se baja
      const C = this.B.cam, qi = C.quaternion.clone().inverse(), T: number[][] = [], u = vr ? 1 : h / 2 / Math.tan(C.fov * Math.PI / 360); sitio.map((_, i) => i).sort((x, y) => (this.acaT ? (y == this.aca ? 1 : 0) - (x == this.aca ? 1 : 0) : 0) || (this.L[y].pasa ? 1 : 0) - (this.L[x].pasa ? 1 : 0) || x - y).forEach((i) => { let p = sitio[i]; /* primero los otros bosques: son la puerta para ir y para volver */ if (!p) { this.visto[i] = false; return; } let x = 0, y = 0; const mide = () => { v.copy(p).sub(ojo).applyQuaternion(qi); const z = Math.max(.01, -v.z); x = v.x / z * u; y = v.y / z * u; }; mide(); const b = this.caja.children[i] as HTMLElement, f = this.visto[i] ? .9 : 1.08, a = (vr ? .026 * this.nombres[i].userData.ar : (b.offsetWidth || 120) / 2) * f, c = (vr ? .026 : (b.offsetHeight || 44) / 2) * f; const choca = () => T.some((t) => Math.abs(t[0] - x) < t[2] + a && Math.abs(t[1] - y) < t[3] + c); if (borde[i]) for (let n = 1, p0 = p; n <= 12 && choca(); n++) { p = sitio[i] = p0.clone().sub(this.c).applyAxisAngle(e0, (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .14).add(this.c); mide(); }   /* en el borde hay lugar: si otro nombre está ahí, se corre por el borde */ if (choca()) { sitio[i] = null; this.visto[i] = false; } else { T.push([x, y, a, c]); this.visto[i] = true; } });
      if (ver > .02) this.ubicar(); this.geo.cuadro(this.B.Scene, C, dt, O, this.c, this.R, ver, vr ? .034 : 21 / u, u, T);
    }
    if (vr) vr.rayos().forEach((q: any, m: number) => { if (!q || ver < .5 || this.B.adentro.rayo(vr, m, q)) return; let mejor = .075; sitio.forEach((p, j) => { if (!p) return; const a = v.copy(p).sub(q.de).normalize().angleTo(q.hacia); if (a < mejor) { mejor = a; this.ap[m] = j; } }); vr.largo(m, this.ap[m] >= 0 ? sitio[this.ap[m]].distanceTo(q.de) : 3, this.ap[m] >= 0); });
    sitio.forEach((p, i) => { const e = this.nombres[i], b = this.caja.children[i] as HTMLElement; e.visible = !!vr && !!p; if (vr) { if (p) { const l = p.distanceTo(ojo), on = this.ap.indexOf(i) >= 0, t = .052 * l * (on ? 1.3 : 1); e.position.copy(p); e.position.y += .035 * l; e.scale.set(t * e.userData.ar, t, 1); e.material.opacity = on ? 1 : ver; } return; }
      if (!p) { b.style.display = "none"; return; } p.project(this.B.cam); const dentro = Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1; b.style.display = dentro ? "" : "none"; b.style.opacity = "" + ver; b.style.transform = `translate(${r.left + (p.x + 1) / 2 * r.width}px,${r.top + (1 - p.y) / 2 * r.height}px) translate(-50%,-100%)`; });
  }
  /** el gatillo de esa mano, arriba: elige la isla. Devuelve si había una */
  elegir(m: number): boolean { const i = this.ap[m]; if (i === undefined || i < 0) return false; this.ir(i); return true; }
  // ---------------------------------------------------------------- los árboles, apoyados en su lugar de la esfera
  /** EL BOSQUE NO DESAPARECE (FCA #274: «subiendo en modo águila desaparecieron los árboles, desapareció todo»): lejos sigue en su lugar del planeta, chico, y del otro lado lo tapa el horizonte.
   *  `mueve` = de dónde está plantado a dónde se lo ve ahora. Al volver por otra isla brota ahí, que es donde se va a bajar */
  /** cuánto cubre el planeta al SUELO del bosque: al ganar altura, sí; al alejarse volando bajo, no, que es el mismo suelo */ private cubre = 0;
  private q0 = new THREE.Quaternion(); private C0 = new THREE.Vector3(); private hayAncla = false; private mueve: any = null; private otra = -1; private otraT = 0; private misma = true; private ojoB: any = null; private movido0 = false; private som = -1;
  get conserva(): boolean { return this.hayAncla && this.unico; }
  private apoyar(dt: number) {
    this.mueve = null; if (this.nuevo || !this.llena || !this.conserva) { this.otra = -1; return; } const G = this.grupo, c = G.position, k = G.scale.x / RP, R = G.quaternion.clone().multiply(this.q0.clone().inverse()), b = this.C0.clone(); b.y += RP * this.su; let g = 1;
    const o = this.sale == 2 && this.llega >= 0 ? this.L[this.llega] : null; if (o && o.A) {
      const w = this.P.lugares[this.llega].clone().applyQuaternion(G.quaternion), d = new THREE.Vector3(o.x - b.x, RP * this.su, o.z - b.z).normalize(), N = new THREE.Quaternion().setFromUnitVectors(d, w); if (this.otra != this.llega) { this.otra = this.llega; this.otraT = 0; this.misma = R.angleTo(N) < .6; } this.otraT += dt;
      if (this.misma) R.slerp(N, SU(0, 2.5, this.otraT)); else { R.copy(N); g = Math.max(.001, SU(0, 1.8, this.otraT)); }
    } else this.otra = -1;
    const e = this.B.cam.position.clone().sub(c), D = e.length() / k, u = Y.clone().applyQuaternion(R); if (u.angleTo(e) > Math.acos(Math.min(1, RP * this.su / D)) + .75) return;   // atrás del horizonte, con copas y todo
    const m = new THREE.Matrix4().compose(c, R, new THREE.Vector3(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-this.C0.x, -this.C0.y, -this.C0.z)); if (g < 1) m.multiply(new THREE.Matrix4().makeTranslation(b.x * (1 - g), b.y * (1 - g), b.z * (1 - g))).multiply(new THREE.Matrix4().makeScale(g, g, g)); this.mueve = m;
  }
  /** desde dónde se mira a los árboles, medido en el bosque: de eso depende con cuánto detalle se dibuja cada uno */
  mirador(cam: any): any { if (!this.mueve) return cam; const q = this.ojoB = this.ojoB || cam.clone(); q.fov = cam.fov; q.aspect = cam.aspect; new THREE.Matrix4().getInverse(this.mueve).multiply(cam.matrixWorld).decompose(q.position, q.quaternion, q.scale); q.scale.set(1, 1, 1); q.updateProjectionMatrix(); q.updateMatrixWorld(true); return q; }
  /** cuánto se inclinó el mundo */
  private eje = new THREE.Quaternion(); private sube = 0;
  /** UN SOLO PLANETA: el suelo del bosque son los triángulos del planeta, desde el primer paso, en realista y en líneas de nivel */
  get unico(): boolean { const B = this.B; return B.combado && B.piso3 > .01 && !!B.escena.entorno.piso; }
  /** cuánto se curvan las nubes vistas desde acá */
  get curvaNubes(): number { return this.puesto ? this.sube / (RP * this.su) : 0; }
  /** le dice al planeta dónde está parado el bosque */
  private marcar(si: boolean) {
    const U = this.P.U, s = this.B.escena.entorno.piso, b = U.uBo.value, u = s && s.U; if (!u || !u.tRel || !u.tRel.value || !si || this.lee < 1) { b.x = 0; return; } U.tBo.value = u.tRel.value; b.set(u.uRelOn.value > .5 ? 1 : 0, u.uRelAncho.value, RP, this.su); U.uBoA.value = u.uAncho.value; U.uBoC.value = 1 / RP; if (this.llena && this.movido) return;
    s.grupo.getWorldPosition(this.base); this.q0.copy(this.q); this.C0.set(this.base.x, this.base.y - RP * this.su, this.base.z); this.hayAncla = true; const i = this.q.clone().inverse(), x = new THREE.Vector3(1, 0, 0).applyQuaternion(i), y = Y.clone().applyQuaternion(i), z = new THREE.Vector3(0, 0, 1).applyQuaternion(i); U.uMarco.value.set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z);
  }
  /** hacia dónde es «arriba» desde el centro del planeta, que no queda justo debajo de la cámara: las nubes se curvan alrededor de él */
  get cenit(): any { return this.puesto ? this.T.clone().multiply(this.eje) : new THREE.Quaternion(); }
  get incl(): any { return this.puesto ? this.T : new THREE.Quaternion(); }
  /** a qué altura se ve el borde de la Tierra (seno del ángulo): 0 parado en el suelo, más abajo cuanto más alto */
  get borde(): number { if (!this.puesto || !this.unico) return 0; const c = RP / (RP + Math.max(0, this.B.vuela.alza)); return -Math.sqrt(1 - c * c) * SU(2, 40, this.B.vuela.alza); }
  /** cuánto cielo de espacio, de 0 a 1 */
  get espacio(): number { return this.puesto ? SU(40, 150, this.B.vuela.alza) * (this.k > 0 ? 1 : 0) : 0; }
  /** se volvió al suelo, o se fue a otro lado: no queda nada */
  soltar() { this.cruza = null; this.nuevo = false; this.hayAncla = false; this.mueve = null; this.sale = this.fuera = 0; this.muda = null; const E = this.B.escena.entorno; E.funde.value = 0; if (E.despeja) E.despeja.value = 0; if (E.piso) E.piso.esfera = false; if (E.comba) E.comba.value = this.B.combado ? 1 / RP : 0; if (this.B.cielo && !(this.B.astros && this.B.astros.va)) this.B.cielo.malla.quaternion.set(0, 0, 0, 1); this.puesto = false; this.k = this.tapa = this.listo = this.antes = 0; this.destino = -1; this.movido = false; if (this.P) this.P.fundir(0); if (this.capa) this.capa.apagar(); if (this.grupo) this.mostrar(false); }
  /** lo último antes de dibujar: con el planeta entero, el bosque no se dibuja; al cuadro siguiente se le devuelve lo que tenía */
  esconder(deja: any[]) { const re = this.B.astros && this.B.astros.va; if (!this.llena && !re) return;   // con el cielo real tampoco: el árbol del cuarto taparía lo que se sale a mirar
    const bo = this.mueve && !re ? this.B.bosque : null; if (bo) {
      deja = deja.concat(bo); bo.matrixAutoUpdate = false; bo.matrix.copy(this.mueve); bo.matrixWorldNeedsUpdate = true; this.movido0 = true; const T = new Set(this.B.viv.M.map((m: any) => m.o)); for (const x of bo.children) if (!T.has(x) && x.visible) { x.visible = false; this.ocultos.push(x); }
      const s = this.B.escena.sombra.U.uSombra; this.som = s.value; s.value = 0;   // el mapa de sombras está hecho para el bosque en su sitio
    }
    for (const x of this.B.Scene.children) if (x != this.grupo && x.name != "isla" && x.name != "geografia" && x.name != "estrellas-reales" && x.name != "cielo" && (re || x.name != "fondo" && x.name != "manto" /* las nubes siguen ahí al salir volando bajo (FCA #270) */) && x.name != "tunel" && deja.indexOf(x) < 0 && x.visible) { x.visible = false; this.ocultos.push(x); } }
  devolver() { if (this.movido0) { const b = this.B.bosque; b.matrix.identity(); b.matrixAutoUpdate = true; b.matrixWorldNeedsUpdate = true; this.movido0 = false; } if (this.som >= 0) { this.B.escena.sombra.U.uSombra.value = this.som; this.som = -1; } for (const x of this.ocultos) x.visible = true; this.ocultos.length = 0; }
}
