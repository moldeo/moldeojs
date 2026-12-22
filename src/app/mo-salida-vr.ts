import * as THREE from "three";

/**
 * SALIDA «VR» (FCA 22-dic-2026): con `?salida=vr` CUALQUIER .mol, sin tocarlo, se ve en un casco (WebXR). Modo SUPERFICIE: el cuadro que el
 * motor ya dibuja en su textura (moRenderManager.m_RendererTarget) va sobre una superficie delante de quien mira, una vez por ojo.
 *   vr_forma = curva (default) | plana | domo · vr_distancia = metros (2.5) · vr_escala = tamaño (1; en el domo, 1 = 180°)
 * Gatillo del control = volver a centrar la obra donde se está mirando. Sin `?salida=vr` este archivo no hace nada.
 * three r110: el administrador se llama `renderer.vr`, y con `enabled` cambia la cámara de TODO render ⇒ se prende sólo para el último paso.
 */
export class moSalidaVR {
  sesion: any = null; error = ""; cuadros = 0;
  private R: any; private escena = new THREE.Scene(); private camara = new THREE.PerspectiveCamera(70, 1, .05, 1000);
  private malla: THREE.Mesh = null; private aspecto = 0; private centrar = false; private boton: HTMLButtonElement; private q: URLSearchParams;
  private es = /^es/i.test(navigator.language || "");

  static pedida(): boolean { try { return new URLSearchParams(window.location.search).get("salida") == "vr"; } catch (e) { return false; } }

  constructor(private RM: any, donde: HTMLElement) {
    this.R = RM.m_Renderer; this.q = new URLSearchParams(window.location.search);
    const b = this.boton = document.createElement("button"); b.className = "mo-vr"; b.type = "button";
    b.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;min-height:44px;padding:10px 22px;border:1px solid rgba(255,255,255,.6);border-radius:24px;background:rgba(0,0,0,.65);color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer";
    b.onclick = () => this.entrar(); donde.appendChild(b); this.ofrecer();
  }

  private decir(es: string, en: string, puede: boolean) { this.boton.textContent = this.es ? es : en; this.boton.disabled = !puede; this.boton.style.display = ""; }

  private ofrecer() {
    const xr = (navigator as any).xr, no = () => this.decir("Este navegador no tiene VR", "VR is not available in this browser", false);
    this.boton.style.display = "none";
    if (!xr || !xr.isSessionSupported) { no(); return; }
    xr.isSessionSupported("immersive-vr").then((si: boolean) => si ? this.decir("Ver en VR", "View in VR", true) : no(), no);
  }

  entrar() {
    if (this.sesion) return; this.error = ""; this.boton.disabled = true;
    // "local" es el espacio que toda sesión inmersiva trae; la obra se pone a la altura de la mirada, así que no hace falta el piso
    (navigator as any).xr.requestSession("immersive-vr").then((s: any) => {
      this.sesion = s; this.centrar = true; this.boton.style.display = "none";
      s.addEventListener("select", () => this.centrar = true);
      // r110 no suelta la sesión al terminar: sin setSession(null) sigue «presentando» y la página queda congelada en la imagen doble
      s.addEventListener("end", () => { this.sesion = null; this.R.vr.enabled = false; this.R.vr.setSession(null); this.R.setRenderTarget(null); this.R.clear(); this.ofrecer(); });
      this.R.vr.setReferenceSpaceType("local"); this.R.vr.setSession(s);
    }).catch((e: any) => { this.error = String(e && e.message || e); console.error("VR:", this.error); this.decir("No se pudo entrar en VR · reintentar", "Could not enter VR · retry", true); });
  }

  private num(n: string, d: number, min: number, max: number): number { const v = parseFloat(this.q.get(n)); return isFinite(v) ? Math.min(max, Math.max(min, v)) : d; }

  /** la superficie se hace doblando un plano: así la imagen nunca queda espejada */
  private armar(aspecto: number) {
    const forma = this.q.get("vr_forma") || "curva", r = this.num("vr_distancia", 2.5, .5, 50), k = this.num("vr_escala", 1, .1, 2);
    const g: any = new THREE.PlaneBufferGeometry(1, 1, 64, 32), p = g.attributes.position, ancho = r * 1.4 * k, giro = Math.PI * k;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      if (forma == "domo") { const a = x * giro, e = y * Math.min(Math.PI, giro / aspecto); p.setXYZ(i, r * Math.cos(e) * Math.sin(a), r * Math.sin(e), -r * Math.cos(e) * Math.cos(a)); }
      else if (forma == "plana") p.setXYZ(i, x * ancho, y * ancho / aspecto, -r);
      else { const a = x * ancho / r; p.setXYZ(i, r * Math.sin(a), y * ancho / aspecto, -r * Math.cos(a)); }
    }
    g.computeBoundingSphere();
    if (this.malla) { this.malla.geometry.dispose(); this.malla.geometry = g; }
    else { this.malla = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false })); this.malla.frustumCulled = false; this.escena.add(this.malla); }
    this.aspecto = aspecto;
  }

  /** después de moConsole.Draw: el mismo cuadro, ahora para los dos ojos */
  dibujar() {
    const R = this.R; if (!this.sesion || !R.vr.isPresenting()) return;
    const t = this.RM.m_RendererTarget, a = t.width / t.height; if (!this.malla || Math.abs(a - this.aspecto) > .001) this.armar(a);
    const m = this.malla.material as THREE.MeshBasicMaterial; if (m.map != t.texture) { m.map = t.texture; m.needsUpdate = true; }
    if (this.centrar) {
      const c = R.vr.getCamera(this.camara), d = new THREE.Vector3(); this.malla.position.setFromMatrixPosition(c.matrixWorld);
      d.set(0, 0, -1).transformDirection(c.matrixWorld); this.malla.rotation.set(0, Math.atan2(-d.x, -d.z), 0); this.centrar = false;
    }
    R.setRenderTarget(null); R.setClearColor(0x000000, 1); R.clear(); R.vr.enabled = true;
    try { R.render(this.escena, this.camara); this.cuadros++; } finally { R.vr.enabled = false; R.setClearColor(0x000000, 0); }
  }
}
