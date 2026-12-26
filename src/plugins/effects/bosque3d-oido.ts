import * as THREE from "three";

/**
 * EL BOSQUE ESCUCHA (FCA 26-dic-2026: «que sea sensible al sonido, al micrófono»). Se prende a mano y sólo por esa visita.
 *  - VOZ o ambiente (120 a 2000 Hz) → viento en los árboles y luz. AGUDO (2500 a 9000 Hz: palmas, silbidos) → los animales se agitan.
 *  - Se acostumbra al lugar: sigue el ruido de fondo de cada banda y responde a lo que lo supera.
 *  - Mientras está prendido hay un punto rojo a la vista, siempre.
 * Sólo mide: no graba, no guarda y no sale del casco. El sonido del bosque no depende de esto: si subiera con el micrófono, se alimentaría solo.
 */
const RED = 2048;
export class OidoBosque {
  prendido = false; estado = "apagado";   // apagado · pide · oye · negado
  voz = 0; agudo = 0; marca: any; private flujo: any = null; private ctx: any = null; private an: any = null; private bins: Float32Array = null; private fondo = [-60, -60]; private vez = 0; private antes = 0;
  constructor(private avisa: (t: string) => void) {
    const c = document.createElement("canvas"); c.width = 320; c.height = 72; const x = c.getContext("2d"); x.fillStyle = "rgba(8,18,24,.8)"; x.beginPath(); x.arc(36, 36, 36, Math.PI / 2, Math.PI * 1.5); x.arc(284, 36, 36, -Math.PI / 2, Math.PI / 2); x.fill(); x.fillStyle = "#ff5a5a"; x.beginPath(); x.arc(42, 36, 13, 0, 7); x.fill(); x.fillStyle = "#eef9f6"; x.font = "600 34px system-ui, 'DejaVu Sans', sans-serif"; x.textBaseline = "middle"; x.fillText("Micrófono", 72, 38);
    const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; this.marca = new THREE.Mesh(new THREE.PlaneBufferGeometry(.21, .047), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); this.marca.renderOrder = 24; this.marca.frustumCulled = false; this.marca.visible = false;
  }
  cambiar() { if (this.prendido) { this.prendido = false; this.soltar(); this.estado = "apagado"; } else { this.prendido = true; this.fondo = [-60, -60]; } }
  private abrir() {
    const vez = ++this.vez, m: any = navigator.mediaDevices, A = (window as any).AudioContext || (window as any).webkitAudioContext, no = (t: string) => { this.prendido = false; this.estado = "negado"; this.avisa(t); }; if (!m || !m.getUserMedia || !A) { no("Este navegador no da el micrófono"); return; } this.estado = "pide";
    m.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }).then((s: any) => {
      if (vez != this.vez || !this.prendido) { s.getTracks().forEach((t: any) => t.stop()); return; } this.flujo = s; const c = this.ctx = new A(), an = this.an = c.createAnalyser(); an.fftSize = RED; an.smoothingTimeConstant = .3; this.bins = new Float32Array(an.frequencyBinCount); c.createMediaStreamSource(s).connect(an); if (c.resume) c.resume(); this.antes = performance.now(); this.estado = "oye";
      s.getTracks()[0].onended = () => { if (this.flujo == s) { this.soltar(); no("Se cortó el micrófono"); } };
    }).catch((e: any) => { console.error("bosque oído:", e); if (vez == this.vez) no("Sin permiso para el micrófono"); });
  }
  private soltar() { this.vez++; if (this.flujo) { this.flujo.getTracks().forEach((t: any) => { t.onended = null; t.stop(); }); this.flujo = null; } if (this.ctx) { this.ctx.close(); this.ctx = null; } this.an = null; }
  private banda(a: number, b: number): number { const h = this.ctx.sampleRate / RED; let s = 0; for (let i = Math.max(1, Math.round(a / h)); i < Math.min(this.bins.length, Math.round(b / h)); i++) s += Math.pow(10, this.bins[i] / 10); return 10 * Math.log(s + 1e-10) / Math.LN10; }
  /** cada cuadro en el casco. `ocupado` = otro usa el micrófono (comentar, grabar): se suelta y después vuelve solo */
  cuadro(ocupado: boolean, cam: any, dt: number) {
    if (this.prendido && ocupado && this.estado != "espera") { this.soltar(); this.estado = "espera"; } else if (this.prendido && !ocupado && (this.estado == "apagado" || this.estado == "espera" || this.estado == "negado")) this.abrir();
    let v = 0, g = 0;
    if (this.estado == "oye" && this.an) {
      this.an.getFloatFrequencyData(this.bins); const L = [this.banda(120, 2000), this.banda(2500, 9000)], nace = performance.now() - this.antes < 1200, F = this.fondo;
      for (let i = 0; i < 2; i++) F[i] = nace ? L[i] : F[i] + (L[i] - F[i]) * (1 - Math.exp(-dt / (L[i] < F[i] ? .6 : 14)));   // baja rápido; sube despacio: hablar no lo mueve, un ventilador sí
      if (!nace) { const n = (i: number, piso: number) => L[i] < piso ? 0 : Math.max(0, Math.min(1, (L[i] - F[i] - 6) / 24)); v = n(0, -75); g = n(1, -75); }
    }
    this.voz += (v - this.voz) * (1 - Math.exp(-dt * (v > this.voz ? 7 : 1.3))); this.agudo += (g - this.agudo) * (1 - Math.exp(-dt * (g > this.agudo ? 14 : 1.1)));
    this.mostrar(!!this.flujo, cam);
  }
  /** al salir del casco */
  /** la marca roja: siempre a la vista mientras algo escucha (también cuando se le habla, bosque3d-habla.ts) */
  mostrar(si: boolean, cam: any) { const m = this.marca; m.visible = si; if (si) { m.position.set(0, .36, -1).applyQuaternion(cam.quaternion).add(cam.position); m.quaternion.copy(cam.quaternion); } }
  apagar() { this.prendido = false; this.soltar(); this.estado = "apagado"; this.voz = this.agudo = 0; this.marca.visible = false; }
}
