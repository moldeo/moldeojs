import { comoVa, contestado, estadoDe, TINTA } from "./bosque3d-senderos";
import * as THREE from "three";

/**
 * LECTOR: los comentarios abiertos, adentro del casco, de a uno (foto o video, lo dicho, quién, dónde y las respuestas) con su audio.
 * Muestra exactamente lo que trae la lista de la computadora (mismo orden, mismos permisos). Nada suena hasta que la persona lo pide, y se corta al pasar, cerrar o salir.
 */
const W = 992, H = 744, F = "px system-ui, 'DejaVu Sans', sans-serif", seg = (s: number) => Math.floor(s / 60) + ":" + ("0" + Math.floor(s % 60)).slice(-2);

export class Lector {
  tex: any; private cv = document.createElement("canvas"); private el: any = null; private im: any = null; private m: any = null; private t = -1; private falla = false; private toma = 0;

  /** S = [{ s, f }] en el orden de la lista; adj/dicho/fecha = los del efecto, para no contar distinto lo mismo */
  constructor(private S: any[], public i: number, private de: any) { this.cv.width = W; this.cv.height = H; this.tex = new THREE.CanvasTexture(this.cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false; this.ir(i); }
  ir(i: number) {
    this.cortar(); this.i = Math.max(0, Math.min(this.S.length - 1, i)); const s = this.S[this.i].s, M: any[] = [].concat(this.de.adjuntos(s), ...(s.resp || []).map((r: any) => this.de.adjuntos(r))), foto = this.de.adjuntos(s).filter((m: any) => m.k == "capture")[0];
    this.im = null; this.falla = false; this.m = M.filter((m) => m.k == "video")[0] || M.filter((m) => m.k == "audio")[0] || null;
    if (this.m) { const e = this.el = document.createElement(this.m.k == "video" ? "video" : "audio") as any; e.playsInline = true; e.preload = this.m.k == "video" ? "auto" : "none"; e.onloadeddata = () => { if (this.el == e) this.pintar(); }; e.onended = () => { if (this.el == e) { e.currentTime = 0; this.t = -1; } }; e.onerror = () => { if (this.el == e) { this.falla = true; this.pintar(); } }; e.src = this.m.url; }
    if (foto && !(this.m && this.m.k == "video")) { const im = new Image(), n = this.i; im.onload = () => { if (this.i == n && im.naturalWidth) { this.im = im; this.pintar(); } }; im.src = foto.url; }
    this.pintar();
  }
  suena(): boolean { return !!this.el && !this.falla && !this.el.paused && !this.el.ended; }
  sonar() { const e = this.el; if (!e || this.falla) return; if (this.suena()) { e.pause(); return; } e.play().catch((x: any) => { if (this.el != e || x && x.name == "AbortError") return; console.error("bosque lector:", x); this.falla = true; this.pintar(); }); }
  cortar() { const e = this.el; if (!e) return; this.el = null; e.onerror = e.onended = e.onloadeddata = null; e.pause(); e.removeAttribute("src"); e.load(); }
  /** cada cuadro: el video avanza a 15 por segundo, para no cargar al casco */
  cuadro(now: number) { const e = this.el; if (e && this.m.k == "video" && now - this.toma > 66 && e.readyState > 1 && e.currentTime != this.t) { this.toma = now; this.t = e.currentTime; this.pintar(); } }
  botones(): any[] {
    const n = this.S.length, L: any[] = [{ id: "", t: this.falla ? "No se pudo reproducir" : (this.i + 1) + " de " + n + (this.suena() ? "  " + seg(this.el.currentTime) : ""), rojo: this.falla }]; if (this.i > 0) L.push({ id: "antes", t: "Anterior" });
    if (this.el && !this.falla) L.push({ id: "sonar", t: this.suena() ? "Pausa" : (this.m.k == "video" ? "Ver" : "Escuchar") + (this.m.s ? " " + seg(this.m.s) : ""), on: true }); if (this.i < n - 1) L.push({ id: "despues", t: "Siguiente" }); L.push({ id: "cancelar", t: "Cerrar" }); return L;
  }
  private pintar() {
    const c = this.cv.getContext("2d"), { s, f } = this.S[this.i], D = this.de, m = 36, L: any[] = [];
    const poner = (t: string, z: number, color: string, max: number, alto = z * 1.3) => { if (!t) return; c.font = z + F; const R: string[] = []; let l = ""; for (const q of t.split(/\s+/)) { if (l && c.measureText(l + " " + q).width > W - 2 * m) { R.push(l); l = q; } else l = l ? l + " " + q : q; } R.push(l); if (R.length > max) { R.length = max; R[max - 1] += "…"; } R.forEach((q) => L.push({ q, z, color, alto })); };
    const vid = this.el && this.m.k == "video" && this.el.readyState > 1 ? this.el : null, im = vid || this.im;
    poner(D.dicho(s), im ? 32 : 40, "#f1fbf8", im ? 5 : 8); poner([s.q, D.fecha(s.f), f ? (s.pieza ? s.n + " de " : "") + f.o.d.nombre : s.donde].filter((x: any) => x).join(" · "), 28, "#a9c6c2", 2); poner(s.cita || "", 28, "#a9c6c2", 1);
    for (const r of contestado(s, (q: any) => D.dicho(q))) poner(r.t, r.eq ? 29 : 27, r.eq ? TINTA[2] : "#d6efe9", r.eq ? 4 : 2); poner(comoVa(s), 26, TINTA[estadoDe([s])], 1);
    let alto = L.reduce((a, l) => a + l.alto, 0), y = 28; c.fillStyle = "#0b151b"; c.fillRect(0, 0, W, H); c.textBaseline = "top";
    if (im) { const iw = vid ? vid.videoWidth : im.naturalWidth, ih = vid ? vid.videoHeight : im.naturalHeight, h = Math.min(H - 60 - alto - 14, (W - 2 * m) * ih / iw), w = h * iw / ih; if (h > 60) { c.drawImage(im, (W - w) / 2, y, w, h); y += h + 14; } } else y = Math.max(28, (H - alto) / 2);
    for (const l of L) { if (y + l.alto > H - 8) break; c.font = l.z + F; c.fillStyle = l.color; c.fillText(l.q, m, y); y += l.alto; } this.tex.needsUpdate = true;
  }
}
