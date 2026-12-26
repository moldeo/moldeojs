import * as THREE from "three";

/**
 * SALIDA «VR» (FCA 22-dic-2026): con `?salida=vr` CUALQUIER .mol, sin tocarlo, se ve en un casco (WebXR). Modo SUPERFICIE: el cuadro que el
 * motor ya dibuja en su textura (moRenderManager.m_RendererTarget) va sobre una superficie delante de quien mira, una vez por ojo.
 *   vr_forma = curva (default) | plana | domo · vr_distancia = metros (2.5) · vr_escala = tamaño (1; en el domo, 1 = 180°)
 * Modo ESPACIO: un efecto con escena propia en metros (bosque3d) la entrega en cada Draw con `espacio(...)`: se dibuja directo al casco, una vez por
 * ojo, y quien mira está ADENTRO. Mientras un efecto la entrega, la superficie no se muestra (los demás efectos del .mol no se ven en el casco).
 *   vr_boton = auto: el botón dice «Entrar en VR», va arriba y aparece SÓLO si hay casco (en la computadora o el teléfono la página queda igual).
 * Gatillo del control = volver a centrar la obra donde se está mirando. Sin `?salida=vr` este archivo no hace nada.
 * three r110: el administrador se llama `renderer.vr`, y con `enabled` cambia la cámara de TODO render ⇒ se prende sólo para el último paso.
 */
export class moSalidaVR {
  sesion: any = null; error = ""; cuadros = 0;
  private R: any; private escena = new THREE.Scene(); private camara = new THREE.PerspectiveCamera(70, 1, .05, 1000);
  private camara2 = new THREE.PerspectiveCamera(70, 1, .05, 1000); private malla: THREE.Mesh = null; private aspecto = 0; private centrar = false; private boton: HTMLButtonElement; private q: URLSearchParams;
  private piso = true; private rig = new THREE.Group(); private lugar: any = null;
  private es = /^es/i.test(navigator.language || "");

  apretado = [false, false]; private manos: any[] = []; private gatillo = -1; private armada = true;

  static pedida(): boolean { try { return new URLSearchParams(window.location.search).get("salida") == "vr"; } catch (e) { return false; } }

  constructor(private RM: any, private donde: HTMLElement) {
    this.R = RM.m_Renderer; this.rig.add(this.camara2);
    // r110 sólo enlaza los controles que ya existen cuando se abre la sesión
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, -1]), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8ff0d8, transparent: true, opacity: .6, depthTest: false })), c = this.R.vr.getController(i); l.frustumCulled = false; l.renderOrder = 21; l.scale.z = 3; c.add(l); this.rig.add(c); this.manos.push({ c, l });
    }
    this.q = new URLSearchParams(window.location.search);
    const b = this.boton = document.createElement("button"); b.className = "mo-vr"; b.type = "button";
    b.style.cssText = "position:fixed;left:50%;" + (this.auto() ? "top:18px" : "bottom:24px") + ";transform:translateX(-50%);z-index:9999;min-height:44px;padding:10px 22px;border:1px solid rgba(255,255,255,.6);border-radius:24px;background:rgba(0,0,0,.65);color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer";
    b.onclick = () => this.entrar(); donde.appendChild(b); if (this.auto()) this.cartel(donde); this.ofrecer();
  }

  /** el mismo gesto de las galerías VR de Folio: un cartel grande antes de entrar. «Continuar sin VR» lo cierra y queda el botón chico arriba. */
  private placa: HTMLElement = null; private chico = "";
  private cartel(donde: HTMLElement) {
    const d = this.placa = document.createElement("div"), h = document.createElement("h2"), t = document.createElement("p"), s = document.createElement("button"); d.className = "mo-vr-cartel"; this.chico = this.boton.style.cssText;
    d.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:9998;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background:rgba(4,7,11,.82);color:#dff3ee;font:400 16px/1.5 system-ui,sans-serif";
    h.textContent = this.es ? "Tu Forest está listo para el casco" : "Your Forest is ready for the headset"; h.style.cssText = "margin:0 0 8px;font:700 28px/1.2 system-ui,sans-serif";
    t.textContent = this.es ? "Tocá el botón para entrar y caminar entre los árboles" : "Press the button to step in and walk among the trees"; t.style.cssText = "margin:0 0 28px;opacity:.8";
    s.type = "button"; s.textContent = this.es ? "Continuar sin VR" : "Continue without VR"; s.style.cssText = "margin-top:20px;min-height:44px;padding:10px 24px;border:1px solid rgba(255,255,255,.35);border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer";
    s.onclick = () => this.cerrar(donde);
    this.boton.style.cssText = "min-height:72px;min-width:320px;padding:18px 48px;border:0;border-radius:14px;background:#7fe0d0;color:#04070b;font:700 22px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 28px rgba(127,224,208,.35)";
    d.appendChild(h); d.appendChild(t); d.appendChild(this.boton); d.appendChild(s); donde.appendChild(d);
  }
  /** en el cartel: dar permiso al micrófono antes de entrar (adentro del casco la pregunta del navegador puede no verse). Sólo si todavía no se contestó. */
  pedirMicrofono() {
    const n: any = navigator; if (!this.placa || !n.mediaDevices || !n.permissions) return;
    n.permissions.query({ name: "microphone" }).then((e: any) => {
      if (e.state != "prompt" || !this.placa) return; const b = document.createElement("button"); b.type = "button"; b.className = "mo-vr-mic"; b.textContent = this.es ? "Permitir el micrófono para comentar con la voz" : "Allow the microphone to comment by voice";
      b.style.cssText = "margin-top:20px;min-height:44px;padding:10px 24px;border:1px solid #7fe0d0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer";
      b.onclick = () => n.mediaDevices.getUserMedia({ audio: true }).then((s: any) => { s.getTracks().forEach((t: any) => t.stop()); b.disabled = true; b.textContent = this.es ? "Micrófono listo" : "Microphone ready"; }, () => { b.disabled = true; b.textContent = this.es ? "Sin micrófono: vas a poder comentar con foto y dibujo" : "No microphone: you can still comment with a photo and a drawing"; });
      this.placa.insertBefore(b, this.placa.lastChild);
    }, () => 0);
  }
  private cerrar(donde: HTMLElement) { if (!this.placa) return; const v = this.boton.style.display; this.boton.style.cssText = this.chico; this.boton.style.display = v; donde.appendChild(this.boton); donde.removeChild(this.placa); this.placa = null; }

  private auto(): boolean { return this.q.get("vr_boton") == "auto"; }
  private decir(es: string, en: string, puede: boolean) { this.boton.textContent = this.es ? es : en; this.boton.disabled = !puede; this.boton.style.display = ""; if (this.placa) this.placa.style.display = "flex"; }

  /** navegador de un casco: ahí el botón está siempre, conteste lo que conteste isSessionSupported (FCA 25-dic: en el Quest 3 real no aparecía) */
  casco = /OculusBrowser|Quest|Pico|Wolvic|\bVR\b/i.test(navigator.userAgent || "");
  /** sólo en un casco: deja en el registro del server qué contestó y a cuántos cuadros corre. Sin datos de la persona. */
  private avisar(que: string) { if (this.casco) try { fetch(window.location.pathname + "?mo_vr=" + encodeURIComponent(que.slice(0, 160)), { method: "HEAD", cache: "no-store" }).catch(() => 0); } catch (e) { /* sin aviso */ } }

  private ofrecer() {
    const xr = (navigator as any).xr, si = () => this.auto() ? this.decir("Entrar en VR", "Enter VR", true) : this.decir("Ver en VR", "View in VR", true);
    const no = () => this.auto() ? undefined : this.decir("Este navegador no tiene VR", "VR is not available in this browser", false);
    this.boton.style.display = "none";
    if (!xr) { this.avisar("sin navigator.xr seguro=" + window.isSecureContext); if (this.casco) this.decir("Este navegador no ofrece VR a esta página", "This browser does not offer VR to this page", false); else no(); return; }
    if (this.casco) si();
    if (!xr.isSessionSupported) { this.avisar("sin isSessionSupported"); if (!this.casco) no(); return; }
    xr.isSessionSupported("immersive-vr").then((ok: boolean) => { this.avisar("soporta=" + ok); if (ok) si(); else if (!this.casco) no(); }, (e: any) => { this.avisar("consulta fallida: " + (e && e.name || e)); if (!this.casco) no(); });
  }

  entrar() {
    if (this.sesion) return; this.error = ""; this.boton.disabled = true;
    // con piso (local-floor) la altura es la real de quien mira; si el casco no lo da, "local" (la cabeza es el origen) y la altura la pone el efecto
    (navigator as any).xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }).then((s: any) => {
      this.sesion = s; this.centrar = true; this.cerrar(this.donde); this.boton.style.display = "none"; this.avisar("entro"); const c0 = this.cuadros, t0 = Date.now(); setTimeout(() => { if (this.sesion == s) this.avisar("cps=" + ((this.cuadros - c0) / (Date.now() - t0) * 1000).toFixed(1)); }, 15000); this.boton.style.display = "none";
      s.addEventListener("select", (e: any) => { this.centrar = true; this.gatillo = e.inputSource.handedness == "left" ? 1 : 0; });
      for (const [n, v] of [["selectstart", true], ["selectend", false]] as any[]) s.addEventListener(n, (e: any) => { this.apretado[e.inputSource.handedness == "left" ? 1 : 0] = v; });
      // r110 no suelta la sesión al terminar: sin setSession(null) sigue «presentando» y la página queda congelada en la imagen doble
      s.addEventListener("end", () => { this.sesion = null; this.gatillo = -1; this.apretado = [false, false]; if (this.rig.parent) this.rig.parent.remove(this.rig); this.R.vr.enabled = false; this.R.vr.setSession(null); this.R.setRenderTarget(null); this.R.clear(); this.ofrecer(); });
      const seguir = (piso: boolean) => { if (this.sesion != s) return; this.piso = piso; this.R.vr.setReferenceSpaceType(piso ? "local-floor" : "local"); this.R.vr.setSession(s); };
      s.requestReferenceSpace("local-floor").then(() => seguir(true), () => seguir(false));
    }).catch((e: any) => { this.error = String(e && e.message || e); console.error("VR:", this.error); const n = String(e && e.name || "error"); this.avisar("no entro: " + n + " " + this.error); this.decir("No se pudo entrar en VR (" + n + ") · reintentar", "Could not enter VR (" + n + ") · retry", true); });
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

  presente(): boolean { return !!this.sesion && this.R.vr.isPresenting(); }

  /** Un efecto entrega su escena (metros, piso en y = 0) y dónde está parado quien mira: x, z, giro, y la altura de ojos si el casco no da el piso.
   *  Devuelve la cabeza en ese mundo y `px` = alto de un ojo en pixels, llevado a una cámara de 60° (para el tamaño de los puntos). */
  espacio(escena: any, x: number, z: number, giro: number, ojos: number, suelo = 0): { matriz: THREE.Matrix4, px: number } {
    this.rig.position.set(x, this.piso ? suelo : ojos, z); this.rig.rotation.set(0, giro, 0); this.rig.updateMatrixWorld(true);
    const c = this.R.vr.getCamera(this.camara2), o = c.cameras[0]; this.lugar = escena;
    if (this.rig.parent != escena) escena.add(this.rig);   // los rayos de los controles se ven dentro de la escena
    return { matriz: this.cabeza(c), px: o.viewport.w * o.projectionMatrix.elements[5] * Math.tan(Math.PI / 6) };
  }

  /** el punto medio entre los ojos (la cámara conjunta de three no sirve: está corrida hacia atrás para abarcar los dos) */
  private cabeza(c: any): THREE.Matrix4 {
    const n = c.cameras.length, m = c.cameras[0].matrixWorld.clone(); for (const k of [12, 13, 14]) m.elements[k] = c.cameras.reduce((t: number, o: any) => t + o.matrixWorld.elements[k], 0) / n; return m;
  }
  /** Los controles, en el cuarto (sin contar dónde está parado): cabeza x, z y hacia dónde mira; palancas; giro de a pasos; `gatillo` = mano que
   *  apretó desde el último cuadro (0 derecha o única, 1 izquierda, -1 ninguna). Se llama UNA vez por cuadro. */
  mando(): { x: number, z: number, mira: number, avanza: number, lado: number, giro: number, gatillo: number } {
    const e = this.cabeza(this.R.vr.getCamera(this.camara)).elements, m = { x: e[12], z: e[14], mira: Math.atan2(e[8], e[10]), avanza: 0, lado: 0, giro: 0, gatillo: this.gatillo }, k = (v: number) => Math.abs(v) < .15 ? 0 : v; let g = 0; this.gatillo = -1;
    for (const f of Array.from(this.sesion.inputSources || []) as any[]) {
      const a = f.gamepad && f.gamepad.axes; if (!a || a.length < 2) continue; const n = a.length > 3 ? 2 : 0; m.avanza -= k(a[n + 1]);
      if (f.handedness == "left") m.lado += k(a[n]); else g = a[n];
    }
    if (Math.abs(g) < .3) this.armada = true; else if (Math.abs(g) > .7 && this.armada) { this.armada = false; m.giro = g > 0 ? -Math.PI / 6 : Math.PI / 6; }
    return m;
  }
  /** el rayo de cada mano en el mundo (null si ese control no está); `largo(i, metros)` lo estira hasta lo que toca */
  rayos(): any[] { return this.manos.map((h) => h.c.visible ? { de: new THREE.Vector3().setFromMatrixPosition(h.c.matrixWorld), hacia: new THREE.Vector3(0, 0, -1).transformDirection(h.c.matrixWorld) } : null); }
  largo(i: number, metros: number, toca: boolean) { const h = this.manos[i]; if (h) { h.l.scale.z = metros; h.l.material.opacity = toca ? 1 : .35; } }

  /** después de moConsole.Draw: el mismo cuadro, ahora para los dos ojos */
  dibujar() {
    const R = this.R; if (!this.presente()) return;
    const L = this.lugar; this.lugar = null; if (L) { this.pasar(L, this.camara2); return; }
    const t = this.RM.m_RendererTarget, a = t.width / t.height; if (!this.malla || Math.abs(a - this.aspecto) > .001) this.armar(a);
    const m = this.malla.material as THREE.MeshBasicMaterial; if (m.map != t.texture) { m.map = t.texture; m.needsUpdate = true; }
    if (this.centrar) {
      const c = R.vr.getCamera(this.camara), d = new THREE.Vector3(); this.malla.position.setFromMatrixPosition(c.matrixWorld);
      d.set(0, 0, -1).transformDirection(c.matrixWorld); this.malla.rotation.set(0, Math.atan2(-d.x, -d.z), 0); this.centrar = false;
    }
    this.pasar(this.escena, this.camara);
  }

  private pasar(escena: any, camara: any) {
    const R = this.R; R.setRenderTarget(null); R.setClearColor(0x000000, 1); R.clear(); R.vr.enabled = true;
    try { R.render(escena, camara); this.cuadros++; } finally { R.vr.enabled = false; R.setClearColor(0x000000, 0); }
  }
}
