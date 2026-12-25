import * as THREE from "three";

/**
 * EL GESTO (FCA, 22-dic-2026): cuánto se quedó el mouse o el dedo en cada zona de la pantalla (0..1). Lo usa la memoria escalar: lo que se toca se
 * recuerda, y cuanto más se queda uno, más fino. No hay velocidad: pasar rápido deja poco tiempo en cada lugar ⇒ trae sólo lo grueso.
 * Sólo escucha (no frena la órbita, el pellizco ni la interfaz). El mouse cuenta con moverse; el dedo, mientras toca.
 */
const M = 64;
export class Gesto {
  private f = new Float32Array(M * M); private px = new Uint8Array(M * M * 4); private p: { [id: number]: number[] } = {}; private t = 0; private vivo = false; private ta = "";
  readonly tex: any;
  constructor(private lienzo: HTMLElement) {
    this.ta = lienzo.style.touchAction; lienzo.style.touchAction = "none";                                  // si no, el navegador se queda con el arrastre del dedo
    this.tex = new THREE.DataTexture(this.px, M, M, THREE.RGBAFormat, THREE.UnsignedByteType); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    for (const e of ["pointermove", "pointerdown"]) window.addEventListener(e, this.va as any, { passive: true });
    for (const e of ["pointerup", "pointercancel"]) window.addEventListener(e, this.suelta as any); document.addEventListener("pointerleave", this.suelta as any); window.addEventListener("blur", this.nada);
  }
  /** [x, y, xAnterior, yAnterior] en 0..1, y hacia arriba */
  private va = (e: PointerEvent) => {
    const te = (window as any).moTouchEdit; if (te && te.enabled) return; if (e.pointerType != "mouse" && e.type == "pointermove" && !this.p[e.pointerId]) return;
    const r = this.lienzo.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height, q = this.p[e.pointerId]; if (q) { q[0] = x; q[1] = y; } else this.p[e.pointerId] = [x, y, x, y];
  };
  private suelta = (e: PointerEvent) => { if (e.pointerType != "mouse" || e.type == "pointerleave") delete this.p[e.pointerId]; };
  private nada = () => { this.p = {}; };
  /** un cuadro: `radio` en fracción del alto; `demora` y `recuerdo` en segundos (recuerdo 0 = no deja rastro) */
  paso(radio: number, demora: number, recuerdo: number) {
    const now = performance.now(), dt = Math.min(.1, (now - this.t) / 1000), F = this.f; this.t = now; const ids = Object.keys(this.p); if (!ids.length && !this.vivo) return;
    const r = this.lienzo.getBoundingClientRect(), asp = r.width / Math.max(1, r.height), R = Math.max(.01, radio), olvido = Math.exp(-dt / Math.max(.02, recuerdo)); let max = 0;
    const toca = new Float32Array(M * M);                                                                // segundos de este cuadro en cada zona
    for (const id of ids) {
      const q = this.p[id as any], dx = (q[0] - q[2]) * asp, dy = q[1] - q[3], n = Math.min(64, Math.max(1, Math.ceil(Math.hypot(dx, dy) / (R * .4))));
      for (let s = 1; s <= n; s++) {
        const cx = q[2] + (q[0] - q[2]) * s / n, cy = q[3] + (q[1] - q[3]) * s / n;
        for (let j = Math.max(0, Math.floor((cy - R) * M)); j < Math.min(M, Math.ceil((cy + R) * M)); j++) for (let i = Math.max(0, Math.floor((cx - R / asp) * M)); i < Math.min(M, Math.ceil((cx + R / asp) * M)); i++) {
          const d = Math.hypot(((i + .5) / M - cx) * asp, (j + .5) / M - cy) / R; if (d < 1) toca[j * M + i] += dt / n * (1 - d * d) * (1 - d * d);
        }
      }
      q[2] = q[0]; q[3] = q[1];
    }
    for (let k = 0; k < M * M; k++) {
      const a = toca[k]; let v = F[k]; v = a > 0 ? v + (1 - v) * (1 - Math.exp(-a / Math.max(.01, demora))) : v; if (a < dt * .05) v *= olvido; if (v < .002) v = 0;
      F[k] = v; if (v > max) max = v; this.px[k * 4] = Math.round(v * 255);
    }
    this.vivo = max > 0; this.tex.needsUpdate = true;
  }
  dispose() {
    for (const e of ["pointermove", "pointerdown"]) window.removeEventListener(e, this.va as any); for (const e of ["pointerup", "pointercancel"]) window.removeEventListener(e, this.suelta as any);
    document.removeEventListener("pointerleave", this.suelta as any); window.removeEventListener("blur", this.nada); this.tex.dispose(); this.lienzo.style.touchAction = this.ta;
  }
}
