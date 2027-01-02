import * as THREE from "three";
/**
 * IR CON UN ANIMAL (FCA 2-ene-2027: «cliquear en una abeja… hace solidaria la cámara a ese animal… el comportamiento de base es que sigas la visión de esa unidad… y que cada animal vea cierta representación de la base de datos»).
 * Se sigue a ESE individuo, no a la especie: si se posa en un comentario, se mira el comentario; si cruza el bosque, se cruza con él.
 * Cada animal es UNA preconfiguración, en datos (MODO): cuánto de real tiene el bosque, qué parte de los datos se enciende, desde cuán atrás y hacia dónde se mira. Sumar un animal es sumar una fila.
 * Para que no maree: la cámara acompaña su lugar y su rumbo ya suavizados; nunca su aleteo, su balanceo ni su inclinación. En el casco, además, no gira sola: la cabeza y la palanca son de la persona (`sigue_giro` 1 = gira con él).
 * Se lo puede manejar con las teclas o la palanca; al soltar vuelve de a poco a lo suyo. Al salir se vuelve al lugar y a la mirada de antes.
 */
export const DE = (f: any) => f.ticket ? "colibri" : f.tarea ? "mariposa" : "abeja";   // cada cosa, su animal
export interface Modo { n: string; /** qué ve, en palabras */ ve: string; /** mirada 1 = se atenúa el bosque y se encienden los datos */ mirada: number; /** sólo se encienden los de este animal */ solo: string; /** parámetros del bosque mientras se va con él */ pone: any; atras: number; arriba: number; baja: number; veloz: number; alto: boolean; /** mira al medio del bosque, no hacia donde va */ centro?: boolean; }
export const MODO: { [e: string]: Modo } = {
  abeja: { n: "Abeja", ve: "los comentarios", mirada: 1, solo: "abeja", pone: { realista: 0 }, atras: .75, arriba: .22, baja: -.16, veloz: 1.8, alto: false },
  mariposa: { n: "Mariposa", ve: "las tareas", mirada: 1, solo: "mariposa", pone: { realista: .25 }, atras: .85, arriba: .25, baja: -.16, veloz: 1.5, alto: false },
  colibri: { n: "Colibrí", ve: "los tickets", mirada: 1, solo: "colibri", pone: { realista: .5 }, atras: .75, arriba: .2, baja: -.14, veloz: 2.6, alto: false },
  condor: { n: "Cóndor", ve: "los proyectos, desde arriba", mirada: 0, solo: "", pone: { realista: 1, condor_ancho: 44, condor_alto: 30 }, atras: 5, arriba: 2.4, baja: -.78, veloz: 12, alto: true, centro: true },
  estornino: { n: "Estornino", ve: "el bosque desde la bandada", mirada: 0, solo: "", pone: { realista: .8 }, atras: 2.3, arriba: .55, baja: -.3, veloz: 6, alto: true },
  enjambre: { n: "Abeja", ve: "los comentarios, con su enjambre", mirada: 1, solo: "", pone: { realista: .25 }, atras: .8, arriba: .2, baja: -.16, veloz: 1.8, alto: false },
};
/** Cada individuo mira un poco a su manera (FCA: «puede tener alteraciones según el individuo»): más cerca o más lejos, más alto, más ligero. Sale de quién es, así que el mismo mira siempre igual. `v` 0 = todos los de una especie iguales.
 * Lo que es propio de la especie no cambia: lo que ve, y un bosque nada real (0) o del todo real (1) sigue así. */
export const suyo = (M: Modo, id: number, v: number): Modo => {
  const d = (n: number) => { const x = Math.sin(id * 12.9898 + n * 78.233) * 43758.5453; return (2 * (x - Math.floor(x)) - 1) * v; }, pone = { ...M.pone }, r = pone.realista;
  if (r > 0 && r < 1) pone.realista = +Math.max(0, Math.min(1, r + d(1) * .8 * r * (1 - r))).toFixed(3);
  return { ...M, pone, atras: M.atras * (1 + .3 * d(2)), arriba: M.arriba * (1 + .4 * d(3)), baja: M.baja + .07 * d(4), veloz: M.veloz * (1 + .25 * d(5)) };
};
const PI2 = Math.PI * 2, corta = (a: number) => a - PI2 * Math.round(a / PI2), suave = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export class Sigue {
  /** el animal: uno de `adentro.abejas`, o el cóndor */ de: any = null; e = ""; private L = new THREE.Vector3(); private rumbo = 0; private antes: any = null; private u = 0; private T = 1; private sale: any = null; private libre = 0; private yaw = 0; private pitch = 0; private cartel: HTMLElement = null; private alto = 1.6; private cab = [0, 0]; /** en el casco, hacia dónde se miraba al entrar: el animal queda de ese lado */ private cara = 0; /** el modo de la especie, a su manera */ private M: Modo = null;
  constructor(private B: any) {}
  get va(): boolean { return !!this.de; }
  get modo(): Modo { return this.de && !this.sale ? this.M : null; }
  get condor(): boolean { return this.e == "condor" && !!this.de && !this.sale; }
  /** en el cuarto la escena no se mueve nunca, y la nave lleva los muebles: ahí no se va con nadie */
  get puede(): boolean { const B = this.B; return !B.plantado && !B.nave.va && !(B.astros && B.astros.va) && !(B.enVR && (window as any).moSalidaVR.real); }
  private lugar(): any { return this.e == "condor" ? this.B.condor.malla && this.B.condor.malla.visible ? this.B.condor.malla.position : null : this.de.gr ? this.de.gr.hay && this.de.gr.uno == this.de ? this.de.o.position : null : this.B.adentro.abejas.indexOf(this.de) >= 0 && this.de.o.visible ? this.de.o.position : null; }
  /** su número entre los suyos */
  private quien(q: any): number { return q == "condor" ? 1000 + this.B.condores.indexOf(this.B.condor) : q.gr ? 2000 + q.i : this.B.adentro.abejas.indexOf(q); }
  private hacia(): number { return this.e == "condor" ? this.B.condor.rumbo : this.de.o.rotation.y; }

  /** el medio del bosque, entre todos sus árboles */
  get medio(): { x: number; z: number } { const T = this.B.T; let x = 0, z = 0; for (const o of T) { x += o.x; z += o.z; } return { x: x / (T.length || 1), z: z / (T.length || 1) }; }
  /** hacia dónde mira: donde va, o el medio del bosque */
  private mira(M: Modo): number { if (!M.centro) return this.rumbo; const c = this.medio, x = c.x - this.L.x, z = c.z - this.L.z; return Math.hypot(x, z) < 4 ? this.B.yaw - Math.PI : Math.atan2(x, z); }

  /** `q` = uno de los animales, o "condor" */
  tomar(q: any): boolean {
    if (q && q.malla) { if (this.de && this.B.condor != q) this.dejar(); this.B.condor = q; q = "condor"; }   // uno de los tres
    const B = this.B, e = q == "condor" ? "condor" : q && q.e; if (!MODO[e] || !this.puede) return false; if (this.de) this.dejar(); if (q.gr) q.gr.uno = q;
    this.de = q; this.e = e; const l = this.lugar(); if (!l) { if (q.gr) q.gr.uno = null; this.de = null; return false; }
    B.cerrar(); B.cerrar3D(); const M = this.M = suyo(MODO[e], this.quien(q), Math.max(0, Math.min(1, B.num("animal_varia", 1)))), p = B.pos, v = B.vuela;
    this.antes = { x: p.x, y: p.y, z: p.z, yaw: B.yaw, pitch: B.pitch, va: v.va, alza: v.meta, mirada: B.mirada, pone: {} };
    for (const k of Object.keys(M.pone)) { this.antes.pone[k] = B.ajuste[k]; B.ajuste[k] = M.pone[k]; }
    B.viaje = B.vuelo = null; B.baja = false; B.mirada = M.mirada; if (M.mirada) B.refrescar();
    this.L.copy(l); this.rumbo = this.hacia(); this.libre = 0; this.sale = null; this.u = 0; this.yaw = B.yaw; this.pitch = B.pitch; this.alto = B.num("altura_ojos", 1.6); this.cab = [0, 0];
    if (B.enVR) { const m = (window as any).moSalidaVR.mando(.5); this.alto = Math.max(.6, Math.min(2.2, B.cam.position.y - (B.piso || 0) - v.alza)); this.cab = [m.x, m.z]; this.cara = m.mira; this.u = 1; B.yaw = this.mira(M) + Math.PI - m.mira; if (B.tunel) B.tunel.corte(); B.adentro.decir(M.n + ": ve " + M.ve + ". Gatillo sobre " + (e == "abeja" || e == "mariposa" ? "ella" : "él") + ": volver", 6000); }
    else { this.T = Math.max(1.4, Math.min(3.6, .9 + l.distanceTo(p) / 14)); this.avisar(M); } return true;
  }
  /** vuelve a donde estaba */
  soltar() {
    if (!this.de || this.sale) return; const B = this.B; this.devolver(); this.avisar(null);
    if (B.enVR || !this.antes) { this.dejar(); if (B.tunel) B.tunel.corte(); return; } this.sale = { x: B.pos.x, y: B.pos.y, z: B.pos.z, yaw: B.yaw, pitch: B.pitch }; this.u = 0;
  }
  /** lo que puso el animal se saca, salvo lo que la persona movió mientras tanto */
  private devolver() { const A = this.antes, M = this.M, B = this.B; if (!A || A.listo) return; A.listo = true; for (const k of Object.keys(M.pone)) if (B.ajuste[k] === M.pone[k]) { if (A.pone[k] === undefined) delete B.ajuste[k]; else B.ajuste[k] = A.pone[k]; } B.mirada = A.mirada; }
  private dejar() { const B = this.B, A = this.antes; this.devolver(); this.avisar(null); this.de = this.sale = this.antes = null; if (!A) return; B.vuela.poner(A.va, A.alza); B.pos.x = A.x; B.pos.z = A.z; B.yaw = A.yaw; B.pitch = A.pitch; B.piso = null; B.pisar(0); }

  /** lo que lo corre quien lo maneja, y el giro que eso le da. Lo llama quien dibuja al animal, ya puesto en su lugar. Devuelve el rumbo */
  empuje(q: any, v: any, rumbo: number, dt: number): number {
    const m = q.manda; if (!m) return rumbo; const l = m.p.length(); if (!(m.hace < .25)) { const veloz = Math.min(l, dt * Math.min(m.v, .15 + l * .5)); if (l > .001) m.p.multiplyScalar(1 - veloz / l); m.k *= Math.exp(-dt * .8); if (l < .02 && m.k < .02) { q.manda = null; return rumbo; } } m.hace += dt;
    v.add(m.p); const s = this.B.alto(v.x, v.z) + .5; if (v.y < s) { m.p.y += s - v.y; v.y = s; } return rumbo + corta(m.g - rumbo) * m.k;
  }
  private manejar(dir: any, dt: number) {
    const q = this.e == "condor" ? this.B.condor : this.de, v = this.M.veloz, m = q.manda = q.manda || { p: new THREE.Vector3(), k: 0, g: this.hacia(), v, hace: 0, w: new THREE.Vector3() }; m.hace = 0; m.w.lerp(dir, 1 - Math.exp(-dt * 3)); m.p.addScaledVector(m.w, v * dt); if (m.p.length() > 60) m.p.setLength(60);
    if (Math.hypot(dir.x, dir.z) > .2) { m.g += corta(Math.atan2(dir.x, dir.z) - m.g) * (1 - Math.exp(-dt * 3)); m.k += (1 - m.k) * (1 - Math.exp(-dt * 4)); } this.libre = 1.6;
  }
  /** reemplaza al caminar mientras se va con él. `av` y `la` = adelante y al costado, `su` = arriba; `mira` = hacia dónde está girada la cabeza en el casco, `incl` = cuánto mira hacia arriba */
  cuadro(dt: number, av: number, la: number, su: number, mira: number, incl: number) {
    const B = this.B, p = B.pos, vr = B.enVR, M = this.M, A = this.antes, l = this.sale ? null : this.lugar(); if (!this.sale && (!l || !this.puede)) { this.soltar(); if (!this.de) return; }
    if (this.sale) {   // en pantalla: se vuelve volando, con la misma suavidad con la que se fue
      const S = this.sale; this.u = Math.min(1, this.u + dt / 1.8); const s = suave(this.u); this.pone(S.x + (A.x - S.x) * s, S.y + (A.y - S.y) * s, S.z + (A.z - S.z) * s, false); B.yaw = S.yaw + corta(A.yaw - S.yaw) * s; B.pitch = S.pitch + (A.pitch - S.pitch) * s; if (this.u >= 1) this.dejar(); return;
    }
    if (B.yaw != this.yaw || B.pitch != this.pitch) this.libre = Math.max(this.libre, 2.5);   // la persona giró la vista: se la respeta un rato
    if (av || la || su) { const a = B.yaw + mira, c = Math.cos(incl), d = new THREE.Vector3(-Math.sin(a) * c * av + Math.cos(a) * la, Math.sin(incl) * av + su, -Math.cos(a) * c * av - Math.sin(a) * la); if (d.length() > 1) d.normalize(); this.manejar(d, dt); }
    const k = (t: number) => 1 - Math.exp(-dt / t), L = this.L; L.x += (l.x - L.x) * k(.28); L.z += (l.z - L.z) * k(.28); L.y += (l.y - L.y) * k(.6); this.rumbo += corta(this.hacia() - this.rumbo) * k(.8); this.libre -= dt;
    const gira = Math.max(0, Math.min(1, B.num("sigue_giro", vr ? 0 : 1))); if (this.libre <= 0 && gira) { B.yaw += corta(this.mira(M) + Math.PI - mira - B.yaw) * k(.9) * gira; if (!vr) B.pitch += (M.baja - B.pitch) * k(.9); }
    const le = Math.max(0, Math.min(6, B.num("sigue_lejos", 1))), a = B.yaw + (vr ? this.cara : 0), x = L.x + Math.sin(a) * M.atras * le, z = L.z + Math.cos(a) * M.atras * le, y = Math.max(L.y + M.arriba * le, B.alto(x, z) + .45);
    if (this.u < 1) { this.u = Math.min(1, this.u + dt / this.T); const s = suave(this.u); this.pone(A.x + (x - A.x) * s, A.y + (y - A.y) * s, A.z + (z - A.z) * s, M.alto); } else this.pone(x, y, z, M.alto);
    this.yaw = B.yaw; this.pitch = B.pitch;
  }
  /** los ojos en ese punto */
  private pone(x: number, y: number, z: number, alto: boolean) {
    const B = this.B, c = this.cab, a = B.yaw, v = B.vuela; B.piso = B.alto(x, z); v.va = alto; v.alza = Math.max(-1, y - B.piso - this.alto);
    B.pos.x = x - (c[0] * Math.cos(a) + c[1] * Math.sin(a)); B.pos.z = z - (c[1] * Math.cos(a) - c[0] * Math.sin(a)); B.pos.y = B.piso + B.num("altura_ojos", 1.6) + v.alza;
  }
  /** en pantalla: con quién se va, qué ve y cómo se vuelve */
  private avisar(M: Modo) {
    if (this.cartel) { this.cartel.remove(); this.cartel = null; } if (!M) return;
    const c = this.cartel = document.createElement("div"); c.id = "bosque3d-sigue"; c.setAttribute("role", "status"); c.style.cssText = "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:41;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 24px);box-sizing:border-box;background:rgba(11,21,27,.92);color:#d6efe9;border-radius:12px;padding:6px 6px 6px 16px;font:400 14px/1.35 system-ui,sans-serif";
    const t = document.createElement("span"); t.textContent = M.n + " · ve " + M.ve; c.appendChild(t); const b = document.createElement("button"); b.textContent = "Volver"; b.style.cssText = "min-height:44px;padding:0 16px;border:0;border-radius:8px;background:rgba(255,255,255,.12);color:inherit;font:600 14px/1 system-ui,sans-serif;cursor:pointer"; b.onclick = () => this.soltar(); c.appendChild(b); document.body.appendChild(c);
  }
  /** en pantalla: qué animal hay en ese punto del lienzo, y a cuántos pixels */
  en(x: number, y: number): any {
    const B = this.B; if (!this.puede) return null; const v = new THREE.Vector3(), w = B.tam.w, h = B.tam.h, foco = h / 2 / Math.tan(B.cam.fov * Math.PI / 360); let m: any = null;
    const ve = (q: any, o: any, t: number, lejos: number) => { const l = o.distanceTo(B.pos); if (l > lejos) return; v.copy(o).project(B.cam); if (v.z >= 1) return; const g = Math.hypot((v.x + 1) / 2 * w - x, (1 - v.y) / 2 * h - y); if (g < Math.max(16, t * foco / l) && (!m || g < m.g)) m = { q, g }; };
    for (const b of B.adentro.abejas) if (b.o.visible && b != this.de) ve(b, b.o.position, b.o.scale.x * .6, 26); for (const k of B.condores) { const c = k.malla; if (c && c.visible && !(this.condor && k == B.condor)) ve(k, c.position, 1.6, 400); } if (m) return m;
    const de = B.cam.position, q = B.deGrupo(de, v.set(x / w * 2 - 1, 1 - y / h * 2, .5).unproject(B.cam).sub(de).normalize().clone(), 14 / foco); return q && q != this.de ? { q, g: 14 } : null;
  }
}
