import * as THREE from "three";
/**
 * GUARDAR LA VISTA (FCA 28-dic-2026, #223: «tenemos que poder guardar las cosas, entiendo que estoy en una situación medio satelital»).
 * Una vista es desde dónde se mira: el lugar, hacia dónde, a qué altura y cómo está girado el planeta. Se guardan las últimas ocho en este casco (como las huellas): no van al servidor.
 * Volver no es un viaje: la imagen se cierra y se abre ya en el otro lado, que marea menos.
 */
const LLAVE = "moBosqueVistas", TOPE = 8, R3 = (x: number) => Math.round(x * 1000) / 1000;
export interface Vista { x: number; z: number; a: number; va: boolean; alza: number; n: string; cu: number; pl: any; }
export class Vistas {
  L: Vista[] = []; private i = -1; /** la que hay que poner en el próximo cuadro */ pide: Vista = null;
  constructor(private B: any) { try { const l = JSON.parse(localStorage.getItem(LLAVE) || "[]"); if (Array.isArray(l)) this.L = l.filter((v) => v && [v.x, v.z, v.a, v.alza].every((n) => typeof n == "number" && isFinite(n))).slice(-TOPE); } catch (e) { /* sin vistas guardadas */ } }
  /** desde los ojos, no desde el centro del cuarto: se vuelve al mismo punto aunque la persona esté parada en otro lado */
  guardar(): string {
    const B = this.B, c = B.cam, d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), n = B.aguila.nombre() || this.cerca(c.position);
    this.L.push({ x: R3(c.position.x), z: R3(c.position.z), a: R3(Math.atan2(-d.x, -d.z)), va: B.vuela.va, alza: R3(B.vuela.alza), n, cu: Date.now(), pl: B.aguila.foto() }); while (this.L.length > TOPE) this.L.shift(); this.i = this.L.length - 1;
    try { localStorage.setItem(LLAVE, JSON.stringify(this.L)); } catch (e) { return "No se pudo guardar en este casco"; } return "Vista guardada · " + this.dice(this.L[this.i]);
  }
  private cerca(p: any): string { let m = 1e9, n = ""; for (const o of this.B.T) { const l = Math.hypot(o.x - p.x, o.z - p.z); if (l < m) { m = l; n = o.d.nombre; } } return n; }
  private dice(v: Vista): string { return (v.n ? v.n + " · " : "") + (v.alza < 1 ? "en el suelo" : "a " + Math.round(v.alza) + " m"); }
  /** a la última; si se vuelve a tocar, la anterior, y así */
  volver(): string { const n = this.L.length; if (!n) return "Todavía no guardaste ninguna"; const c = this.i < 0 || this.i >= n ? n - 1 : (this.i - (this.fue ? 1 : 0) + n) % n; this.fue = true; this.i = c; this.pide = this.L[c]; return "Vista " + (c + 1) + " de " + n + " · " + this.dice(this.pide); }
  private fue = false;
  nueva() { this.fue = false; }
}
