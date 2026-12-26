/**
 * EL CUARTO EN LA FOTO Y EN EL VIDEO (FCA 26-dic-2026, #177: «me gustaría que salga la captura de lo que ve la cámara también, porque ahora estoy en el modo cuarto […] solo se ve la animación»).
 * En el modo del cuarto, lo que se ve detrás lo pone el casco y la página no lo recibe. El navegador del Quest ofrece esa cámara aparte, con su propio permiso.
 * Se prende sólo para grabar o sacar la foto y se apaga al terminar. Nada sale del casco hasta tocar «Enviar». El permiso se pide ANTES de entrar: adentro, la pregunta puede no verse.
 */
const RAD = Math.PI / 180;
/** ángulo de la cámara a lo ancho y cuánto mira hacia abajo, en grados. PROVISORIOS: el navegador no los informa de forma documentada; se ajustan con el primer video real */
export const LENTE = { ancho: 72, baja: 0 };
/** la cámara que mira a la persona (en el Quest, su avatar) no sirve de fondo */
const esDeAdentro = (t: any): boolean => { const s = t.getSettings ? t.getSettings() : {}; return s.facingMode == "user" || /front|avatar|selfie|user/i.test(t.label || ""); };
export class Fondo {
  v: any = document.createElement("video"); private constructor(private s: any) { this.v.srcObject = s; this.v.muted = true; this.v.playsInline = true; }
  /**
   * La cámara que ve el cuarto, EXIGIDA. En el Quest son dos permisos: con el de «cámara» solo, la lista trae nada más que la del avatar («camera 0, facing front») y un pedido con `ideal`
   * la entrega sin avisar (le pasó a FCA el 26-dic). Con «Headset cameras» aparecen «camera 1» y «camera 2, facing back» (izquierda y derecha).
   */
  static pedir(): Promise<any> {
    const M = (navigator as any).mediaDevices, q = (v: any) => M.getUserMedia({ video: { ...v, width: { ideal: 1280 }, height: { ideal: 960 } } });
    return Fondo.afuera().then((L) => L.length ? q({ deviceId: { exact: L[L.length - 1].deviceId } }) : q({ facingMode: { exact: "environment" } }));
  }
  /** las cámaras que miran al cuarto; vacía si el navegador no las muestra (los nombres se ven sólo con permiso) */
  static afuera(): Promise<any[]> { const M = (navigator as any).mediaDevices; return M && M.enumerateDevices ? M.enumerateDevices().then((L: any[]) => L.filter((d) => d.kind == "videoinput" && (/back|environment|passthrough/i.test(d.label) || /^camera 2 [12]$/i.test(d.label))), () => []) : Promise.resolve([]); }
  static nombres(): Promise<string> { const M = (navigator as any).mediaDevices; return M && M.enumerateDevices ? M.enumerateDevices().then((L: any[]) => L.filter((d) => d.kind == "videoinput").map((d) => d.label || "?").join("; ") || "ninguna", () => "?") : Promise.resolve("?"); }
  static permiso(): Promise<string> { const n: any = navigator; if (!n.mediaDevices || !n.mediaDevices.getUserMedia || !n.permissions) return Promise.resolve("no"); return n.permissions.query({ name: "camera" }).then((e: any) => e.state, () => "no"); }
  /** null = no hay (sin permiso, sin cámara, o no es la de afuera): se graba igual, sin el cuarto */
  static abrir(avisa: (t: string) => void): Promise<Fondo> {
    return Fondo.permiso().then((e) => {
      if (e != "granted") { avisa("camara=" + e); return null; }
      return Fondo.pedir().then((s: any) => {
        const t = s.getVideoTracks()[0], c = t.getSettings ? t.getSettings() : {}, f = new Fondo(s); avisa("camara=" + [t.label, c.facingMode, c.width + "x" + c.height, c.frameRate].join("|")); avisa("camara-datos=" + Object.keys(c).join());
        if (esDeAdentro(t)) { f.cerrar(); return null; }
        const listo = new Promise<Fondo>((si, no) => { const x = setTimeout(() => no(new Error("la cámara no dio imagen")), 3000), mira = () => { if (f.v.videoWidth > 1 && f.v.readyState >= 2) { clearTimeout(x); si(f); } else if (f.s) setTimeout(mira, 30); }; f.v.play().then(mira, no); });
        return listo.catch((e: any) => { f.cerrar(); throw e; });
      });
    }).catch((e: any) => { console.warn("bosque cámara:", e); avisa("camara=falla " + (e && e.name || e)); return null; });
  }
  /** el ángulo vertical más grande que la cámara llena entera, para un cuadro de proporción `asp` */
  campo(asp: number, quiere: number): number { const a = Math.tan(LENTE.ancho * RAD / 2), b = a * this.v.videoHeight / this.v.videoWidth - Math.tan(Math.abs(LENTE.baja) * RAD); return Math.min(quiere, 2 * Math.atan(Math.min(a / asp, b)) / RAD); }
  /** lo que ve la cámara, a la misma escala que una escena dibujada con ese ángulo vertical */
  pintar(x: any, W: number, H: number, campo: number) {
    const g = H / 2 / Math.tan(campo * RAD / 2), w = 2 * g * Math.tan(LENTE.ancho * RAD / 2), h = w * this.v.videoHeight / this.v.videoWidth; x.drawImage(this.v, (W - w) / 2, (H - h) / 2 + g * Math.tan(LENTE.baja * RAD), w, h);
  }
  cerrar() { if (this.s) this.s.getTracks().forEach((t: any) => t.stop()); this.s = null; this.v.srcObject = null; }
}
