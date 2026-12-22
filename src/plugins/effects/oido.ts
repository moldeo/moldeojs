import { moCacheBust } from "../../app/mo-cache-bust";

/**
 * EL OÍDO (FCA, 22-dic-2026): escucha un sonido del proyecto o el micrófono y dice, por octava, cuánto suena (0..1). La octava k está centrada en
 * 62,5·2^k Hz. Lo usa la memoria escalar: cada octava mueve UNA escala de la imagen (las dos se arman duplicando).
 * Nada empieza solo: espera el primer toque o tecla del visitante, y recién ahí suena el archivo o se pide el micrófono. El micrófono sólo se mide:
 * no va a los parlantes, no se graba y no sale del navegador.
 * Dentro del bosque (bosque3d) sólo vive mientras la obra está ABIERTA: al volver a la rama el archivo se pausa y el micrófono se suelta.
 */
export class Oido {
  estado = "esperando";                                  // esperando · escuchando · lejos (en la rama del bosque) · negado · error
  private ctx: any = null; private an: any = null; private el: any = null; private flujo: any = null; private bins: Float32Array = null; private cartel: any = null; private muerto = false;
  readonly nivel = [0, 0, 0, 0, 0, 0, 0, 0];
  constructor(public fuente: string, base: string, private avisa: (e: string) => void) {
    this.url = this.mic ? "" : moCacheBust(/^(https?:)?\//.test(fuente) ? fuente : base + fuente);
    if (this.enRama()) this.estado = "lejos"; else this.pedir();
  }
  /** en la rama = dentro del iframe del bosque y todavía (o de nuevo) cerrada: el bosque le pone aria-hidden */
  private enRama(): boolean { if (!/[?&]salida=bosque/.test(window.location.search)) return false; try { const f = window.frameElement; return !!f && f.hasAttribute("aria-hidden"); } catch (e) { return false; } }
  /** espera un toque, con el cartel que lo dice */
  private pedir() {
    this.estado = "esperando"; this.noPedir(); for (const e of ["pointerup", "keydown"]) window.addEventListener(e, this.gesto);
    const es = /^es/i.test(navigator.language || "es"), c = this.cartel = document.createElement("button"); c.id = "mo-oido";
    c.textContent = this.mic ? (es ? "Tocá para usar el micrófono" : "Tap to use the microphone") : (es ? "Tocá para activar el sonido" : "Tap to turn on the sound");
    c.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:50;background:rgba(11,21,27,.86);color:#eef9f6;border:0;border-radius:22px;padding:12px 18px;font:500 15px/1.2 system-ui,sans-serif;cursor:pointer"; document.body.appendChild(c);
  }
  private noPedir() { for (const e of ["pointerup", "keydown"]) window.removeEventListener(e, this.gesto); if (this.cartel) { this.cartel.remove(); this.cartel = null; } }
  /** deja de oír del todo: micrófono soltado, contexto cerrado */
  private soltar() {
    this.vez++; if (this.el) { this.el.onerror = null; this.el.pause(); this.el.removeAttribute("src"); this.el = null; } if (this.flujo) { this.flujo.getTracks().forEach((t: any) => t.stop()); this.flujo = null; } if (this.ctx) { this.ctx.close(); this.ctx = null; }
  }
  private vez = 0;
  private ronda() {
    const r = this.enRama();
    if (r && this.estado != "lejos") { this.noPedir(); if (this.mic || !this.el || this.estado != "escuchando") this.soltar(); else this.el.pause(); this.estado = "lejos"; }
    else if (!r && this.estado == "lejos") { if (this.el) { this.estado = "escuchando"; this.pausa(false); } else this.pedir(); }
  }
  private url: string;
  get mic(): boolean { return this.fuente == "microfono"; }
  private gesto = () => {
    this.noPedir(); const vez = ++this.vez;
    const A = (window as any).AudioContext || (window as any).webkitAudioContext; if (!A) { this.falla("error", "este navegador no tiene Web Audio"); return; }
    const c = this.ctx = new A(), an = this.an = c.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = .6; an.minDecibels = -100; this.bins = new Float32Array(an.frequencyBinCount); if (c.resume) c.resume();
    if (this.mic) {
      const m: any = navigator.mediaDevices; if (!m || !m.getUserMedia) { this.falla("error", "sin acceso al micrófono (hace falta https)"); return; }
      m.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then((s: any) => { if (vez != this.vez) { s.getTracks().forEach((t: any) => t.stop()); return; } this.flujo = s; c.createMediaStreamSource(s).connect(an); this.estado = "escuchando"; }).catch((e: any) => { if (vez == this.vez) this.falla("negado", "sin micrófono: " + e); });
      return;
    }
    const a = this.el = document.createElement("audio"); a.crossOrigin = "anonymous"; a.loop = true; a.onerror = () => this.falla("error", "no pude abrir el sonido " + this.fuente); a.src = this.url;
    const f = c.createMediaElementSource(a); f.connect(an); an.connect(c.destination); const q = a.play(); if (q && q.then) q.then(() => { if (vez == this.vez) this.estado = "escuchando"; }).catch(() => {}); else this.estado = "escuchando";
  }
  private falla(e: string, t: string) { if (this.muerto) return; this.estado = e; this.avisa(t); }
  /** niveles 0..1 por octava: −70 dB = nada, −25 dB = todo; `ganancia` en dB corre los dos */
  oir(ganancia = 0): number[] {
    this.ronda(); if (this.estado == "lejos") { this.nivel.fill(1); return this.nivel; }   // en la rama la imagen va entera
    if (this.estado != "escuchando") { this.nivel.fill(0); return this.nivel; }
    this.an.getFloatFrequencyData(this.bins); const hz = this.ctx.sampleRate / this.an.fftSize;
    for (let k = 0; k < 8; k++) { const f = 62.5 * Math.pow(2, k), a = Math.max(1, Math.round(f / Math.SQRT2 / hz)), b = Math.min(this.bins.length, Math.round(f * Math.SQRT2 / hz)); let s = 0; for (let i = a; i < b; i++) s += Math.pow(10, this.bins[i] / 10); this.nivel[k] = Math.max(0, Math.min(1, (10 * Math.log(s + 1e-12) / Math.LN10 + ganancia + 70) / 45)); }
    return this.nivel;
  }
  pausa(si: boolean) { if (this.estado == "escuchando" && this.el && this.el.paused != si) { if (si) this.el.pause(); else { const q = this.el.play(); if (q && q.catch) q.catch(() => {}); } } }
  dispose() { this.muerto = true; this.noPedir(); this.soltar(); }
}
