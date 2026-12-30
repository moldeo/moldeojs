/**
 * EL ÁGUILA (FCA 27-dic-2026, #208: «la idea de la vista de águila era ver esos mismos árboles sólo desde una cierta altura»; #207: «literalmente, sobrevolar»).
 * No es otra escena: es la misma persona en el mismo bosque, levantada `alza` metros. Los árboles, las obras y los nombres siguen siendo los mismos.
 * Para que no maree: sube y baja derecho y con suavidad, la velocidad crece y se corta de a poco y es proporcional a la altura (de más alto, el suelo pasa igual de lento), y el piso no la mece: arriba la altura es fija.
 * Más arriba no hay otra pantalla: la misma altura sigue hasta ver el planeta entero (bosque3d-aguila.ts). Se sube y se baja por proporción, no por metros: cada segundo se está una vez y media más lejos.
 */
const MIN = 4, MAX = 42, CIELO = 260, PLANETA = 235, Z = 5;
export class Vuelo {
  va = false; /** metros sobre el lugar donde se estaría parado */ alza = 0; private ida: any = null; private vx = 0; private vz = 0; private vy = 0;
  constructor(private B: any) {}
  /** adónde va, o dónde está */
  get meta(): number { return this.ida ? this.ida.b : this.alza; }
  /** arriba de todo: se está con el planeta más que con el bosque */
  get lejos(): boolean { return this.va && this.meta > 66; }
  /** en pantalla, hacia dónde mira a esta altura: al frente en el suelo, a las copas desde el aire, y arriba al centro del planeta */
  get inclina(): number { const h = this.alza, s = (a: number, b: number) => { const k = Math.max(0, Math.min(1, (h - a) / (b - a))); return k * k * (3 - 2 * k); }; return .12 - .74 * s(0, 9) - .58 * s(12, 42) + .58 * s(74, 135); }
  /** a cuánto sube el águila: que entren el árbol más alto y sus vecinos */
  private get techo(): number { return Math.max(9, Math.min(MAX * .7, Math.max(...this.B.T.map((o: any) => o.A ? o.A.alto : 0)) * 1.7)); }
  private a(h: number) { const q = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? .01 : 1; this.ida = { a: Math.log(this.alza + Z), b: h, u: 0, T: Math.max(1.6, Math.min(this.B.enVR ? 14 : 8, Math.abs(Math.log((h + Z) / (this.alza + Z))) * (this.B.enVR ? (h < this.alza ? 3.6 : 3) : 2.4))) * q }; this.vy = 0; }
  /** `planeta`: hasta verlo entero; si no, sobre los árboles */
  subir(planeta = false) { if (!this.B.T.length) return; if (!this.va) this.vx = this.vz = 0; else if (this.lejos == planeta) return; this.va = true; this.a(planeta ? PLANETA : this.techo); }
  bajar() { if (!this.va) return; this.va = false; this.a(0); }
  /** sin animación: cuando la persona aparece en otro lado */
  posar() { this.va = false; this.alza = this.vx = this.vz = this.vy = 0; this.ida = null; }
  /** ya en esa altura, sin viaje: una vista guardada */
  poner(va: boolean, h: number) { this.va = va; this.alza = va ? Math.max(MIN, Math.min(CIELO, h)) : 0; this.vx = this.vz = this.vy = 0; this.ida = null; }
  /** la altura de este cuadro. `sube` = -1 a 1: la persona siempre puede tomar el mando */
  altura(dt: number, sube: number) {
    const i = this.ida, A = this.B.aguila; if (A.trayendo && this.alza <= 12) { this.vy = 0; return; }   // vuelve de afuera: espera a estar sobre su árbol
    if (i && !(this.va && sube)) { i.u = Math.min(1, i.u + dt / i.T); const s = i.u * i.u * i.u * (i.u * (i.u * 6 - 15) + 10), b = Math.log(i.b + Z); this.alza = i.u >= 1 ? i.b : Math.exp(i.a + (b - i.a) * s) - Z; if (i.u >= 1) this.ida = null; return; }
    this.ida = null; if (!this.va) { this.alza = 0; return; } this.vy += (sube * .42 - this.vy) * (1 - Math.exp(-dt * 3)); this.alza = Math.max(MIN, Math.min(this.B.aguila.puede ? CIELO : MAX, (this.alza + Z) * Math.exp(this.vy * dt) - Z));
  }
  /** cuánto se avanza en este cuadro: `av` y `la` = palanca, `g` = hacia dónde mira */
  paso(dt: number, av: number, la: number, g: number): [number, number] {
    const v = (1.5 + .45 * this.alza) * Math.max(.4, Math.min(3, this.B.num("vuelo_veloz", 1))), q = 1 - Math.exp(-dt * 2.5); this.vx += ((-Math.sin(g) * av + Math.cos(g) * la) * v - this.vx) * q; this.vz += ((-Math.cos(g) * av - Math.sin(g) * la) * v - this.vz) * q; const x = this.vx * dt, z = this.vz * dt, A = this.B.aguila; A.mover(x, z); if (this.B.cielo) this.B.cielo.avanza(x, z, A.nubesAlto); return A.llena ? [0, 0] : [x, z];
  }
}
