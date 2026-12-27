/**
 * EL ÁGUILA (FCA 27-dic-2026, #208: «la idea de la vista de águila era ver esos mismos árboles sólo desde una cierta altura»; #207: «literalmente, sobrevolar»).
 * No es otra escena: es la misma persona en el mismo bosque, levantada `alza` metros. Los árboles, las obras y los nombres siguen siendo los mismos.
 * Para que no maree: sube y baja derecho y con suavidad, la velocidad crece y se corta de a poco y es proporcional a la altura (de más alto, el suelo pasa igual de lento), y el piso no la mece: arriba la altura es fija.
 * El planeta con sus islas es otra cosa y queda aparte (bosque3d-aguila.ts).
 */
const MIN = 4, MAX = 42;
export class Vuelo {
  va = false; /** metros sobre el lugar donde se estaría parado */ alza = 0; private ida: any = null; private vx = 0; private vz = 0; private vy = 0;
  constructor(private B: any) {}
  /** en el aire, aunque ya esté bajando */
  get arriba(): boolean { return this.va || this.alza > .01; }
  /** a cuánto sube: que entren el árbol más alto y sus vecinos */
  private get techo(): number { return Math.max(9, Math.min(MAX * .7, Math.max(...this.B.T.map((o: any) => o.A ? o.A.alto : 0)) * 1.7)); }
  private a(h: number) { const q = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? .01 : 1; this.ida = { a: this.alza, b: h, u: 0, T: Math.max(1.6, Math.min(4.5, Math.abs(h - this.alza) / 4)) * q }; this.vy = 0; }
  subir() { if (this.va || !this.B.T.length) return; this.va = true; this.vx = this.vz = 0; this.a(this.techo); }
  bajar() { if (!this.va) return; this.va = false; this.a(0); }
  /** sin animación: cuando la persona aparece en otro lado */
  posar() { this.va = false; this.alza = this.vx = this.vz = this.vy = 0; this.ida = null; }
  /** la altura de este cuadro. `sube` = -1 a 1 */
  altura(dt: number, sube: number) {
    const i = this.ida; if (i) { i.u = Math.min(1, i.u + dt / i.T); const s = i.u * i.u * i.u * (i.u * (i.u * 6 - 15) + 10); this.alza = i.a + (i.b - i.a) * s; if (i.u >= 1) this.ida = null; return; }
    if (!this.va) { this.alza = 0; return; } this.vy += (sube * (1.5 + .22 * this.alza) - this.vy) * (1 - Math.exp(-dt * 3)); this.alza = Math.max(MIN, Math.min(MAX, this.alza + this.vy * dt));
  }
  /** cuánto se avanza en este cuadro: `av` y `la` = palanca, `g` = hacia dónde mira */
  paso(dt: number, av: number, la: number, g: number): [number, number] {
    const v = 1.2 + .34 * this.alza, q = 1 - Math.exp(-dt * 2.5); this.vx += ((-Math.sin(g) * av + Math.cos(g) * la) * v - this.vx) * q; this.vz += ((-Math.cos(g) * av - Math.sin(g) * la) * v - this.vz) * q; return [this.vx * dt, this.vz * dt];
  }
}
