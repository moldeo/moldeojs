import * as THREE from "three";
/**
 * LA MANO SOBRE EL GRUPO (FCA 2-ene-2027: «que sea interactivo al usuario con la mano o el mouse o el touch»).
 * Despacio o quieta, los que están cerca se acercan: curiosidad. De golpe, se espantan. Nadie le obedece: es una fuerza más, al lado de las tres reglas, y pesa más cuanto más cerca.
 * El mouse cuenta con moverse; el dedo, mientras toca. Si el mouse se olvida quieto, a los 8 s el grupo vuelve a lo suyo.
 */
export class Mano {
  private q: any = null; private t = 0; private ve = 0; /** −1,6 = espanta · 1 = atrae · 0 = no está */ fuerza = 0; private x = 0; private y = 0; private sus = 0;
  private R = new THREE.Raycaster(); private P = new THREE.Plane();
  constructor(private lienzo: HTMLElement) {
    lienzo.style.touchAction = "none"; const mia = (e: any) => { const te = (window as any).moTouchEdit, t = e.target as HTMLElement; return !(te && te.enabled) && !!t && (t == lienzo || t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect"); };
    const va = (e: PointerEvent) => { if (e.type == "pointerdown" ? !mia(e) || e.button > 0 : e.pointerType != "mouse" ? !this.q || this.q.id != e.pointerId : !(this.q && e.buttons) && !mia(e)) return; if (e.pointerType != "mouse" && this.q && this.q.id != e.pointerId) { this.q = null; return; }   // dos dedos: es el zoom
      const r = lienzo.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, now = performance.now(); if (!this.q) { this.q = { id: e.pointerId, x, y }; this.ve = 0; } this.q.id = e.pointerId; this.q.x = x; this.q.y = y; this.q.as = r.width / Math.max(1, r.height); this.t = now; };
    const suelta = (e: any) => { if (e.pointerType != "mouse" || e.type == "pointerleave") this.q = null; };
    for (const n of ["pointerdown", "pointermove"]) window.addEventListener(n, va as any, { passive: true }); for (const n of ["pointerup", "pointercancel"]) window.addEventListener(n, suelta); document.addEventListener("pointerleave", suelta); window.addEventListener("blur", () => { this.q = null; });
    this.px = NaN;
  }
  private px = 0; private py = 0;
  /** cada cuadro. Devuelve [x, y, z, fuerza] en el espacio del grupo. `plano` = el grupo vive en z = 0; si no, el plano que mira a la cámara y pasa por su centro */
  cuadro(dt: number, cam: any, giro: any, plano: boolean): number[] {
    const q = this.q, d = Math.max(1e-3, dt); if (q) { const v = isNaN(this.px) ? 0 : Math.hypot((q.x - this.px) * (q.as || 1), q.y - this.py) / 2 / d; this.ve += (v - this.ve) * (1 - Math.exp(-d * (v > this.ve ? 18 : 5))); this.px = q.x; this.py = q.y; this.x = q.x; this.y = q.y; } else { this.px = NaN; this.ve = 0; }   // en altos de pantalla por segundo
    if (this.ve > 1.6) this.sus = .55; else this.sus = Math.max(0, this.sus - d);   // el susto dura un rato
    const quiere = !q || performance.now() - this.t > 8000 ? 0 : this.sus > 0 ? -1.6 : 1; this.fuerza += (quiere - this.fuerza) * (1 - Math.exp(-d * (quiere < this.fuerza ? 14 : 3))); if (Math.abs(this.fuerza) < .004) { this.fuerza = 0; return [0, 0, 0, 0]; }
    this.R.setFromCamera(new THREE.Vector2(this.x, this.y), cam); giro.updateMatrixWorld(true); const o = new THREE.Vector3().setFromMatrixPosition(giro.matrixWorld), n = plano ? new THREE.Vector3(0, 0, 1).transformDirection(giro.matrixWorld) : cam.getWorldDirection(new THREE.Vector3()), p = this.R.ray.intersectPlane(this.P.setFromNormalAndCoplanarPoint(n, o), new THREE.Vector3());
    if (!p) return [0, 0, 0, 0]; giro.worldToLocal(p); return [p.x, p.y, p.z, this.fuerza];
  }
}
/** el empuje sobre uno que está a `d` (hacia la mano): cero más allá de `R`; al que ya llegó no lo amontona */
export const EMPUJE = `float empuje(float d, float w, float R) { float k = max(0.0, 1.0 - d * d / max(1e-3, R * R)); return w * k * (w > 0.0 ? smoothstep(0.02, 0.22, d / max(1e-3, R)) : 1.0); } `;
