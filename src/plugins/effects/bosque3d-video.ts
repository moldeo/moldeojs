import * as THREE from "three";
import { Fondo } from "./bosque3d-fondo";

/**
 * GRABAR VIDEO dentro del casco (FCA 26-dic-2026: «un botón que sea para grabar video mucho más a mano y después […] enviarlo como comentario»).
 * Graba lo que ve la cabeza, un poco suavizado para que se pueda mirar, con la voz. Adentro del casco el navegador no «muestra» la página, y un
 * lienzo que no se muestra puede no entregar cuadros a captureStream: por eso cada cuadro se escribe directo en la pista (MediaStreamTrackGenerator).
 */
export const VMAX = 180, PESO = 27e6, VW = 960, VH = 540; const RITMO = 15;
/** ¿ENTRA VOZ? (FCA 26-dic: tres videos llegaron mudos y nadie se enteró). Mide el volumen del micrófono mientras graba; no guarda nada de lo que oye */
export class Nivel {
  oyo = false; private ctx: any = null; private an: any = null; private b: Float32Array = null; private t0 = performance.now();
  constructor(s: any) { const A = (window as any).AudioContext || (window as any).webkitAudioContext; try { if (!A || !s || !s.getAudioTracks().length) return; this.ctx = new A(); this.an = this.ctx.createAnalyser(); this.an.fftSize = 1024; this.b = new Float32Array(1024); this.ctx.createMediaStreamSource(s).connect(this.an); if (this.ctx.state == "suspended") this.ctx.resume().catch(() => 0); } catch (e) { this.cerrar(); } }
  /** pasaron 5 s y no entró nada que se parezca a una voz (0,006 = medido sobre sus videos: hablado 46–51 % del tiempo por encima, mudo 0 %) */
  mudo(): boolean { if (!this.an || this.ctx.state != "running") return false; if (!this.oyo) { this.an.getFloatTimeDomainData(this.b); let e = 0; for (let i = 0; i < 1024; i++) e += this.b[i] * this.b[i]; if (Math.sqrt(e / 1024) > .006) this.oyo = true; } return !this.oyo && performance.now() - this.t0 > 5000; }
  cerrar() { if (this.ctx) this.ctx.close().catch(() => 0); this.ctx = this.an = null; }
}
export class Cine {
  nivel: Nivel = null; callado = false;
  /** cada segundo de lo grabado, apenas sale: quien lo recibe lo va guardando */ alGuardar: (b: Blob, n: number) => void = null; private van = 0;
  estado = "pidiendo"; largo = 0; cuadros = 0; conVoz = false; resultado: Promise<any>; private rec: any = null; private mic: any = null; private pista: any = null; private salida: any = null; private trozos: any[] = []; peso = 0; private listo: any; private t0 = 0; private toma = 0; private anulada = false; private cv = document.createElement("canvas"); private cx: any; private cam: any = new THREE.PerspectiveCamera(62, VW / VH, .05, 1000);

  static puede(): boolean { const W: any = window; return !!W.MediaRecorder && ((!!W.MediaStreamTrackGenerator && !!W.VideoFrame) || !!(HTMLCanvasElement.prototype as any).captureStream); }
  /** la persona lo descartó: no se guarda */ tirado = false;
  fondo: Fondo = null; salvar = false;   // `salvar`: se salió del casco grabando; lo grabado se guarda
  /** `cuarto`: en el modo del cuarto propio, para pedir la cámara y que se vea detrás */
  constructor(cabeza: any, cuarto: any = null) {
    this.cv.width = VW; this.cv.height = VH; this.cx = this.cv.getContext("2d"); this.cam.position.copy(cabeza.position); this.cam.quaternion.copy(cabeza.quaternion); this.resultado = new Promise((si) => this.listo = si);
    const md = (navigator as any).mediaDevices; (md && md.getUserMedia ? md.getUserMedia({ audio: true }) : Promise.reject(new Error("sin micrófono"))).then((s: any) => { this.mic = s; }, () => { /* sin micrófono: va sin sonido, y se dice */ }).then(() => cuarto ? Fondo.abrir((t) => cuarto.avisar(t)) : null).then((f: Fondo) => { this.fondo = f; if (f) { this.cam.fov = f.campo(VW / VH, this.cam.fov); this.cam.updateProjectionMatrix(); } if (cuarto) cuarto.fondo(!!f); }).then(() => { if (this.anulada) { this.soltar(); return; } this.armar(); }).catch((e: any) => { console.error("bosque video:", e); this.soltar(); this.estado = "error"; this.listo(null); });
  }
  private armar() {
    const W: any = window; if (W.MediaStreamTrackGenerator && W.VideoFrame) { this.pista = new W.MediaStreamTrackGenerator({ kind: "video" }); this.salida = this.pista.writable.getWriter(); } else this.pista = (this.cv as any).captureStream(RITMO).getVideoTracks()[0];
    const voz = this.mic ? this.mic.getAudioTracks() : []; this.conVoz = voz.length > 0; const tipo = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].filter((t) => W.MediaRecorder.isTypeSupported(t))[0];
    this.rec = new W.MediaRecorder(new W.MediaStream([this.pista].concat(voz)), Object.assign({ videoBitsPerSecond: 2000000, audioBitsPerSecond: 48000 }, tipo ? { mimeType: tipo } : {})); this.rec.ondataavailable = (e: any) => { if (e.data.size) { this.trozos.push(e.data); this.peso += e.data.size; if (this.alGuardar && !this.anulada) this.alGuardar(e.data, this.van++); if (this.peso > PESO) this.parar(); } };   // el server recibe hasta 30 MB por video: antes de pasarse, corta y queda para mandar
    this.rec.onerror = (e: any) => { console.error("bosque video:", e.error || e); this.parar(); };
    this.rec.onstop = () => { this.soltar(); const b = new Blob(this.trozos, { type: (this.rec.mimeType || "video/webm").split(";")[0] }); this.trozos = []; this.estado = b.size && this.cuadros > 2 ? "lista" : "error"; this.listo(this.estado == "lista" ? b : null); };
    this.rec.start(1000); this.nivel = new Nivel(this.mic); this.t0 = performance.now(); this.estado = "graba";
  }
  segundos(): number { return this.estado == "graba" ? (performance.now() - this.t0) / 1000 : this.largo; }
  /** `todo`: con los controles, las manos, el disco y sus botones, menos `fuera` (el cartel que avisa que se graba); si no, sin nada de la `interfaz`.
   *  Cada cuadro del casco: dibuja la escena en el lienzo de la página (nadie lo está viendo), sin tocar lo que va a los ojos */
  cuadro(B: any, vr: any, todo: boolean, fuera: any[], interfaz: any[], dt: number, now: number) {
    if (this.estado != "graba") return; if (this.segundos() >= VMAX) { this.parar(); return; }
    const k = this.fondo ? 1 : 1 - Math.exp(-dt * 7), c = this.cam;   /* con el cuarto detrás no se suaviza: el bosque se despegaría de la casa */
    c.position.lerp(B.cam.position, k); c.quaternion.slerp(B.cam.quaternion, k); if (now - this.toma < 1000 / RITMO - 4) return; this.toma = now; if (this.salida && this.salida.desiredSize <= 0) return;   // la grabadora no da abasto: se saltea un cuadro, no se traba el casco
    const ocultos = todo ? fuera : interfaz, R: any = B.RM.m_Renderer, L = R.domElement, w = Math.min(VW, L.width, Math.floor(L.height * VW / VH)), h = Math.round(w * VH / VW), antes = R.getRenderTarget(), vp = new THREE.Vector4(), px = B.un.px.value, fino = B.un.fino.value, v = ocultos.map((o) => o.visible), pr = R.getPixelRatio(); R.getViewport(vp);
    if (this.fondo) { c.position.copy(B.cam.position); c.quaternion.copy(B.cam.quaternion); this.fondo.acomodar(c); } c.updateMatrixWorld(true); ocultos.forEach((o) => o.visible = false); vr.filmar(todo); B.un.px.value = h / 900; B.un.fino.value = 1;
    try { R.setFramebuffer(null); R.setRenderTarget(null); R.setViewport(0, 0, w / pr, h / pr); R.setClearColor(0x000000, this.fondo ? vr.penumbra : 1); R.clear(); R.render(B.Scene, c); if (this.fondo) this.fondo.pintar(this.cx, VW, VH, c.fov); this.cx.drawImage(L, 0, L.height - h, w, h, 0, 0, VW, VH); }
    finally { vr.filmar(false); R.setClearColor(0x000000, 0); R.setViewport(vp); R.setFramebuffer(vr.sesion ? vr.sesion.renderState.baseLayer.framebuffer : null); R.setRenderTarget(antes); ocultos.forEach((o, i) => o.visible = v[i]); B.un.px.value = px; B.un.fino.value = fino; }
    this.cuadros++; if (this.salida) { const f = new (window as any).VideoFrame(this.cv, { timestamp: Math.round((now - this.t0) * 1000) }); this.salida.write(f).catch(() => f.close()); }
  }
  parar() { if (this.estado != "graba") return; this.largo = this.segundos(); this.estado = "cierra"; if (this.rec.state != "inactive") this.rec.stop(); }
  cancelar() { this.anulada = true; this.parar(); this.soltar(); }
  private soltar() { if (this.nivel) { this.callado = this.nivel.mudo(); this.nivel.cerrar(); } this.nivel = null; if (this.mic) this.mic.getTracks().forEach((t: any) => t.stop()); this.mic = null; if (this.fondo) this.fondo.cerrar(); this.fondo = null; if (this.salida) this.salida.close().catch(() => 0); this.salida = null; if (this.pista && this.pista.stop) this.pista.stop(); this.pista = null; }
}
export function enTexto(b: Blob): Promise<string> { return new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); }); }
