import * as THREE from "three";
import { Fondo } from "../plugins/effects/bosque3d-fondo";
import { calzar, leerCuartos, moCuarto, por } from "./mo-cuarto";
import { moMano } from "./mo-manos";
import { dejarDeMedir, medirSola } from "./mo-medida";
import { guardarDosOjos, guardarPersonas, pideDosOjos, pidePersonas } from "./mo-gl2";
import { PIDE, Profundidad } from "./mo-profundidad";

/**
 * SALIDA «VR» (FCA 22-dic-2026): con `?salida=vr` CUALQUIER .mol, sin tocarlo, se ve en un casco (WebXR). Modo SUPERFICIE: el cuadro que el
 * motor ya dibuja en su textura (moRenderManager.m_RendererTarget) va sobre una superficie delante de quien mira, una vez por ojo.
 *   vr_forma = curva (default) | plana | domo · vr_distancia = metros (2.5) · vr_escala = tamaño (1; en el domo, 1 = 180°)
 * Modo ESPACIO: un efecto con escena propia en metros (bosque3d) la entrega en cada Draw con `espacio(...)`: se dibuja directo al casco, una vez por
 * ojo, y quien mira está ADENTRO. Mientras un efecto la entrega, la superficie no se muestra (los demás efectos del .mol no se ven en el casco).
 *   vr_boton = auto: el botón dice «Entrar en VR», va arriba y aparece SÓLO si hay casco (en la computadora o el teléfono la página queda igual).
 * REALIDAD MIXTA («En tu cuarto», immersive-ar): el casco muestra la habitación y la escena se le suma como luz. `cuartos` = los pisos que el casco escaneó (mo-cuarto.ts);
 *   `penumbra` = cuánto se oscurece la habitación, 0–1. Sólo se ofrece con vr_boton=auto y si el casco dice que puede. La página no recibe la imagen de la cámara.
 * Gatillo del control = volver a centrar la obra donde se está mirando. Sin `?salida=vr` este archivo no hace nada.
 * three r110: el administrador se llama `renderer.vr`, y con `enabled` cambia la cámara de TODO render ⇒ se prende sólo para el último paso.
 */
export class moSalidaVR {
  sesion: any = null; error = ""; cuadros = 0; /** 1 = el casco llega a todos los cuadros que pide; .5 = a la mitad */ ritmo = 1; /** qué se está mostrando, para que la medida se entienda; lo escribe la obra */ nota = ""; private largos = 0; private previo = 0; /** el cuadro más largo de los últimos 30 s, hacia dónde se miraba (grados) y cuántos sombreadores había: para ubicar un tirón (#264) */ private peor = [0, 0, 0];
  private R: any; private escena = new THREE.Scene(); private camara = new THREE.PerspectiveCamera(70, 1, .05, 1000);
  private camara2 = new THREE.PerspectiveCamera(70, 1, .05, 1000); private malla: THREE.Mesh = null; private aspecto = 0; private centrar = false; private boton: HTMLButtonElement; private q: URLSearchParams;
  private piso = true; private rig = new THREE.Group(); private lugar: any = null;
  private es = /^es/i.test(navigator.language || "");

  real = false; penumbra = .35; cuartos: moCuarto[] = null; private boton2: HTMLButtonElement = null; private ref: any = null; private firma = ""; 
  apretado = [false, false]; agarra = [false, false]; private manos: any[] = []; private gatillo = -1; private armada = true;

  static pedida(): boolean { try { return new URLSearchParams(window.location.search).get("salida") == "vr"; } catch (e) { return false; } }

  constructor(private RM: any, private donde: HTMLElement) {
    this.R = RM.m_Renderer; this.rig.add(this.camara2);
    // r110 sólo enlaza los controles que ya existen cuando se abre la sesión
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, -1]), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8ff0d8, transparent: true, opacity: .6, depthTest: false })), c = this.R.vr.getController(i); l.frustumCulled = false; l.renderOrder = 21; l.scale.z = 3; c.add(l); this.rig.add(c);
      const e = new THREE.Mesh(new THREE.SphereBufferGeometry(.011, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8f7c8, transparent: true, depthTest: false })), h = new THREE.Mesh(new THREE.TorusBufferGeometry(.026, .0022, 8, 40), new THREE.MeshBasicMaterial({ color: 0x8ff0d8, transparent: true, opacity: .8, depthTest: false })); e.renderOrder = h.renderOrder = 20; e.frustumCulled = h.frustumCulled = false; h.position.z = .03; c.add(e); c.add(h); const u = this.cuerpo(); c.add(u); const z = new moMano(); this.rig.add(z.malla); /* dónde está cada mano (FCA 26-dic: «no veo mis manos») */ this.manos.push({ c, l, e, h, z, u });
    }
    this.q = new URLSearchParams(window.location.search);
    const b = this.boton = document.createElement("button"); b.className = "mo-vr"; b.type = "button";
    b.style.cssText = "position:fixed;left:50%;" + (this.auto() ? "top:18px" : "bottom:24px") + ";transform:translateX(-50%);z-index:9999;min-height:44px;padding:10px 22px;border:1px solid rgba(255,255,255,.6);border-radius:24px;background:rgba(0,0,0,.65);color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer";
    b.onclick = () => this.entrar(); donde.appendChild(b);
    if (this.auto()) { const c = this.boton2 = document.createElement("button"); c.type = "button"; c.className = "mo-vr-cuarto"; c.textContent = this.es ? "En tu cuarto" : "In your room"; c.style.cssText = b.style.cssText; c.style.top = "74px"; c.style.display = "none"; c.onclick = () => this.entrar(true); donde.appendChild(c); } if (this.auto()) { this.cartel(donde); if (/OculusBrowser|Quest/.test(navigator.userAgent)) medirSola((t) => this.avisar(t)); } this.ofrecer();
  }

  /** el cuerpo del control: sólo aparece en los videos, para que se entienda qué hace la mano (FCA 27-dic, #203: «guardar también cómo es la interacción con el control»). El rayo sale de su punta */
  private cuerpo(): any {
    const g = new THREE.Group(), m = (geo: any, color: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })); o.position.set(x, y, z); o.frustumCulled = false; g.add(o); return o; };
    m(new THREE.CylinderBufferGeometry(.018, .014, .105, 16), 0x5d6b70, 0, -.034, .058).rotation.x = -.93; m(new THREE.SphereBufferGeometry(.024, 18, 12), 0x8b999d, 0, 0, .018).scale.set(1, .7, 1.15); g.userData.gatillo = m(new THREE.SphereBufferGeometry(.0085, 12, 10), 0x8ff0d8, 0, -.019, 0); g.visible = false; return g;
  }
  /** mientras se dibuja un cuadro del video: los controles con su cuerpo, y el gatillo encendido si está apretado */
  filmar(si: boolean) { this.manos.forEach((h, i) => { h.u.visible = si && !h.z.visible; if (si) h.u.userData.gatillo.material.color.setHex(this.apretado[i] ? 0xffc23c : 0x8ff0d8); }); }

  /** el mismo gesto de las galerías VR de Folio: un cartel grande antes de entrar. «Continuar sin VR» lo cierra y queda el botón chico arriba. */
  private placa: HTMLElement = null; private chico = ""; private chico2 = "";
  private cartel(donde: HTMLElement) {
    const d = this.placa = document.createElement("div"), h = document.createElement("h2"), t = document.createElement("p"), s = document.createElement("button"); d.className = "mo-vr-cartel"; this.chico = this.boton.style.cssText;
    d.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:9998;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background:rgba(4,7,11,.82);color:#dff3ee;font:400 16px/1.5 system-ui,sans-serif";
    h.textContent = this.es ? "Tu Forest está listo para el casco" : "Your Forest is ready for the headset"; h.style.cssText = "margin:0 0 8px;font:700 28px/1.2 system-ui,sans-serif";
    t.textContent = this.es ? "Tocá el botón para entrar y caminar entre los árboles" : "Press the button to step in and walk among the trees"; t.style.cssText = "margin:0 0 28px;opacity:.8";
    s.type = "button"; s.textContent = this.es ? "Continuar sin VR" : "Continue without VR"; s.style.cssText = "margin-top:20px;min-height:44px;padding:10px 24px;border:1px solid rgba(255,255,255,.35);border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer";
    s.onclick = () => this.cerrar(donde);
    this.boton.style.cssText = "min-height:72px;min-width:320px;padding:18px 48px;border:0;border-radius:14px;background:#7fe0d0;color:#04070b;font:700 22px system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 28px rgba(127,224,208,.35)";
    d.appendChild(h); d.appendChild(t); d.appendChild(this.boton); if (this.boton2) { this.chico2 = this.boton2.style.cssText; this.boton2.style.cssText = "display:none;margin-top:16px;min-height:60px;min-width:320px;padding:14px 40px;border:2px solid #7fe0d0;border-radius:14px;background:none;color:#dff3ee;font:600 20px system-ui,sans-serif;cursor:pointer"; d.appendChild(this.boton2); } d.appendChild(s); donde.appendChild(d);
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
    // la cámara del casco, sólo si hay modo cuarto: sin ella, la foto y el video salen sin la casa (FCA 26-dic, #177)
    if (this.hayCuarto) Promise.all([n.permissions.query({ name: "camera" }), Fondo.afuera(), Fondo.nombres()]).then(([e, L, todas]: any[]) => {
      this.avisar("permiso-camara=" + e.state + " " + todas); if (e.state == "denied" || L.length || !this.placa) return; const b = document.createElement("button"), a = document.createElement("div"); b.type = "button"; b.className = "mo-vr-cam"; b.textContent = this.es ? "Permitir la cámara para que tus videos muestren el cuarto" : "Allow the camera so your videos show the room";
      b.style.cssText = "margin-top:12px;min-height:44px;padding:10px 24px;border:1px solid #7fe0d0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer"; a.className = "mo-vr-cam-ayuda"; a.setAttribute("role", "status"); a.style.cssText = "margin-top:10px;max-width:34em;line-height:1.45;display:none";
      const listo = () => { b.disabled = true; b.textContent = this.es ? "Cámara lista: se prende sólo al grabar" : "Camera ready: it turns on only while recording"; a.style.display = "none"; };
      const falta = () => { b.disabled = false; b.textContent = this.es ? "Ya la permití: probar otra vez" : "I allowed it: try again"; a.style.display = ""; a.textContent = this.es ? "El casco dio la cámara del avatar, que no ve tu cuarto, y no vuelve a preguntar. En el casco: Ajustes > Privacidad y seguridad > Browser (puede estar dentro de Permisos de apps), y prendé «Headset cameras» (cámaras del visor). Después recargá esta página. Sin eso, los videos muestran sólo el bosque." : "The headset gave the avatar camera, which does not see your room, and it will not ask again. On the headset: Settings > Privacy and safety > Browser (it may be inside App permissions), and turn on “Headset cameras”. Then reload this page. Without it, videos show only the forest."; };
      const mirar = (veces: number): Promise<boolean> => Fondo.afuera().then((q: any[]) => q.length ? true : veces ? new Promise<void>((si) => setTimeout(si, 500)).then(() => mirar(veces - 1)) : false);   // la lista puede tardar en ponerse al día
      b.onclick = () => { b.disabled = true; Fondo.pedir().then((s: any) => { const t = s.getVideoTracks()[0]; this.avisar("permitida=" + (t && t.label)); s.getTracks().forEach((t: any) => t.stop()); listo(); }, (x: any) => mirar(5).then((hay) => { Fondo.nombres().then((q) => this.avisar("permitida=no " + (x && x.name) + " " + q)); if (hay) listo(); else falta(); })); };
      this.placa.insertBefore(b, this.placa.lastChild); this.placa.insertBefore(a, this.placa.lastChild); if (e.state == "granted") falta(); else { a.style.display = ""; a.textContent = this.es ? "Cuando el casco pregunte, tildá «Headset cameras» (cámaras del visor) y después Permitir. La otra opción es la del avatar y no ve tu cuarto." : "When the headset asks, tick “Headset cameras”, then Allow. The other option is the avatar camera and does not see your room."; }
    }, () => 0);
  }
  private cerrar(donde: HTMLElement) { if (!this.placa) return; const v = this.boton.style.display; this.boton.style.cssText = this.chico; this.boton.style.display = v; donde.appendChild(this.boton); if (this.boton2) { const u = this.boton2.style.display; this.boton2.style.cssText = this.chico2; this.boton2.style.display = u; donde.appendChild(this.boton2); } donde.removeChild(this.placa); this.placa = null; }

  private auto(): boolean { return this.q.get("vr_boton") == "auto"; }
  private decir(es: string, en: string, puede: boolean) { this.boton.textContent = this.es ? es : en; this.boton.disabled = !puede; this.boton.style.display = ""; if (this.placa) this.placa.style.display = "flex"; }

  /** navegador de un casco: ahí el botón está siempre, conteste lo que conteste isSessionSupported (FCA 25-dic: en el Quest 3 real no aparecía) */
  casco = /OculusBrowser|Quest|Pico|Wolvic|\bVR\b/i.test(navigator.userAgent || "");
  /** sólo en un casco: deja en el registro del server qué contestó y a cuántos cuadros corre. Sin datos de la persona. */
  /** los tres cuadros más largos de los 3 s que siguen a un cambio (entrar, nave, águila…): sólo el casco de verdad dice cuánto se nota cada uno. `que` = el nombre del botón, nada de la persona */
  private tramo: any = null;
  medir(que: string) { this.cierraTramo(); if (this.casco) this.tramo = { que, t: 0, L: [], n: 0 }; }
  private cierraTramo() { const T = this.tramo; this.tramo = null; if (T && T.n > 20) this.avisar("salto=" + T.que + " " + T.L.map((x: number) => Math.round(x)).join("/") + "ms de " + T.n + " en " + (T.t / 1000).toFixed(1) + "s"); }
  avisar(que: string) { if (this.casco) try { fetch(window.location.pathname + "?mo_vr=" + encodeURIComponent(que.slice(0, 160)), { method: "HEAD", cache: "no-store" }).catch(() => 0); } catch (e) { /* sin aviso */ } }

  private ofrecer() {
    const xr = (navigator as any).xr, si = () => this.auto() ? this.decir("Entrar en VR", "Enter VR", true) : this.decir("Ver en VR", "View in VR", true);
    const no = () => this.auto() ? undefined : this.decir("Este navegador no tiene VR", "VR is not available in this browser", false);
    this.boton.style.display = "none"; if (this.boton2) this.boton2.style.display = "none";
    if (!xr) { this.avisar("sin navigator.xr seguro=" + window.isSecureContext); if (this.casco) this.decir("Este navegador no ofrece VR a esta página", "This browser does not offer VR to this page", false); else no(); return; }
    if (this.casco) si();
    if (!xr.isSessionSupported) { this.avisar("sin isSessionSupported"); if (!this.casco) no(); return; }
    if (this.boton2) xr.isSessionSupported("immersive-ar").then((ok: boolean) => { this.avisar("cuarto=" + ok); this.hayCuarto = ok; if (ok && !this.sesion) { this.boton2.disabled = false; this.boton2.style.display = ""; } }, () => 0);
    xr.isSessionSupported("immersive-vr").then((ok: boolean) => { this.avisar("soporta=" + ok); if (ok) si(); else if (!this.casco) no(); }, (e: any) => { this.avisar("consulta fallida: " + (e && e.name || e)); if (!this.casco) no(); });
  }

  hayCuarto = false;
  /**
   * de la realidad virtual al cuarto propio, y al revés, sin quitarse el casco (FCA 26-dic, #174). Son dos sesiones distintas: se cierra una y se abre la otra.
   * No se simula tapando la cámara: en el modo del cuarto el casco no dibuja su límite de seguridad. Si pide otro toque, la página queda con el botón a la vista.
   */
  mudar(real: boolean) {
    const s = this.sesion; if (!s || this.real == real) return; const t0 = Date.now(); this.avisar("muda=" + (real ? "cuarto" : "bosque"));
    s.end().then(() => { this.entrar(real); let dicho = false; const x = setInterval(() => { const ms = Date.now() - t0; if (this.sesion) { clearInterval(x); this.pedirToque(null); this.avisar("mudo=si " + ms); return; } if (!this.toque && (this.error || ms > 1200)) { this.pedirToque(real); if (!dicho) { dicho = true; this.avisar("mudo=toque " + ms + " " + this.error); } } if (ms > 120000) { clearInterval(x); this.pedirToque(null); this.avisar("mudo=no"); } }, 100); }, (e: any) => { console.error("VR:", e); this.avisar("mudo=no-termina"); });
  }

  /** abrir una sesión exige un toque reciente, y el que se dio adentro del casco se gasta al cerrar la otra: se pide uno, grande y enseguida (en el Quest de FCA quedó 8 s sin decir nada) */
  private toque: any = null;
  private pedirToque(real: boolean) {
    if (this.toque) { this.toque.remove(); this.toque = null; } if (real === null) return;
    const b = this.toque = document.createElement("button"); b.type = "button"; b.className = "mo-vr-toque"; b.textContent = this.es ? (real ? "Tocá para entrar a tu cuarto" : "Tocá para volver al bosque") : (real ? "Tap to enter your room" : "Tap to go back to the forest");
    b.style.cssText = "position:fixed;inset:0;z-index:60;width:100%;height:100%;border:0;background:#071016ee;color:#eafff9;font:600 34px system-ui,sans-serif;cursor:pointer"; b.onclick = () => { b.disabled = true; this.error = ""; this.entrar(real); setTimeout(() => { if (this.toque == b && !this.sesion) b.disabled = false; }, 1500); }; document.body.appendChild(b);
  }

  entrar(real = false) {
    if (this.sesion) return; dejarDeMedir(); this.error = ""; this.boton.disabled = true; if (this.boton2) this.boton2.disabled = true; this.cuartos = null; this.firma = "";
    const dos = real && this.R.capabilities.isWebGL2 && !this.conJuntos(), sonda = real && !dos && this.faltaSonda(); this.vivo = null;
    // con piso (local-floor) la altura es la real de quien mira; si el casco no lo da, "local" (la cabeza es el origen) y la altura la pone el efecto
    (navigator as any).xr.requestSession(real ? "immersive-ar" : "immersive-vr", Object.assign({ optionalFeatures: real ? ["local-floor", "hand-tracking", "plane-detection", "mesh-detection"].concat(sonda || dos ? ["depth-sensing"] : []) : ["local-floor", "hand-tracking"] }, dos ? PIDE : sonda ? { depthSensing: { usagePreference: ["cpu-optimized", "gpu-optimized"], dataFormatPreference: ["luminance-alpha", "float32", "unsigned-short"], formatPreference: ["luminance-alpha", "float32", "unsigned-short"] } } : {})).then((s: any) => {
      if (sonda) this.sondear(s); if (dos) this.vivo = new Profundidad(this.R, s, (t) => this.avisar(t));
      this.sesion = s; this.real = real; this.centrar = true; this.cerrar(this.donde); this.boton.style.display = "none"; this.avisar(real ? "entro cuarto" : "entro"); this.medir(real ? "entra-cuarto" : "entra"); this.avisar("palabras=" + ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition ? "si" : "no")); if (this.boton2) this.boton2.style.display = "none"; const c0 = this.cuadros, t0 = Date.now(); setTimeout(() => { if (this.sesion == s) this.avisar("cps=" + ((this.cuadros - c0) / (Date.now() - t0) * 1000).toFixed(1) + " de " + (s.frameRate || "?") + " largos " + this.largos + " " + this.nota + this.peso()); }, 15000); { let c1 = 0, t1 = 0, l1 = 0; const cada30 = setInterval(() => { if (this.sesion != s) { clearInterval(cada30); return; } const t = Date.now(); if (t1) this.avisar("ritmo=" + ((this.cuadros - c1) / (t - t1) * 1000).toFixed(1) + " de " + (s.frameRate || "?") + " largos " + (this.largos - l1) + " " + this.nota + this.peso() + " · peor " + this.peor[0].toFixed(0) + "ms a " + this.peor[1] + "° prog " + this.peor[2]); this.peor = [0, 0, 0]; c1 = this.cuadros; l1 = this.largos; t1 = t; }, 30000); } this.boton.style.display = "none";
      s.addEventListener("select", (e: any) => { this.centrar = true; this.gatillo = e.inputSource.handedness == "left" ? 1 : 0; });
      for (const [n, v] of [["selectstart", true], ["selectend", false]] as any[]) s.addEventListener(n, (e: any) => { this.apretado[e.inputSource.handedness == "left" ? 1 : 0] = v; });
      for (const [n, v] of [["squeezestart", true], ["squeezeend", false]] as any[]) s.addEventListener(n, (e: any) => { this.agarra[e.inputSource.handedness == "left" ? 1 : 0] = v; });   // el botón del costado
      // r110 no suelta la sesión al terminar: sin setSession(null) sigue «presentando» y la página queda congelada en la imagen doble
      s.addEventListener("end", () => { this.tramo = null; this.sesion = null; this.manos.forEach((h) => h.z.apagar()); this.queHay = ""; this.real = false; this.ref = null; this.cuartos = null; this.crudo = null; this.guardado = null; this.repuesto = false; this.sumar(this.ultima, false); this.ultima = null; this.gatillo = -1; this.apretado = [false, false]; this.agarra = [false, false]; if (this.rig.parent) this.rig.parent.remove(this.rig); this.R.vr.enabled = false; this.R.vr.setSession(null); this.R.setRenderTarget(null); this.R.clear(); this.ofrecer(); });
      this.largos = 0; this.previo = 0; this.ritmo = 1; this.nitidez = 1; this.calculo = 0; this.parejo(s, real);
      const seguir = (piso: boolean) => { if (this.sesion != s) return; this.piso = piso; this.R.vr.setReferenceSpaceType(piso ? "local-floor" : "local"); if (this.vivo) { const V = this.vivo, antes = (_t: number, f: any) => { if (this.sesion != s) return; s.requestAnimationFrame(antes); V.cuadro(f, this.ref, this.usaVivo); }; s.requestAnimationFrame(antes); } this.capa(s); const cada = (_t: number, f: any) => { if (this.sesion != s) return; if (this.previo && _t - this.previo > 1500 / (s.frameRate || 72)) this.largos++; if (this.previo && this.tramo) { const T = this.tramo, d = _t - this.previo; T.t += d; T.n++; T.L.push(d); T.L.sort((a: number, b: number) => b - a); T.L.length = Math.min(3, T.L.length); if (T.t > 3000) this.cierraTramo(); } if (this.previo && _t - this.previo > this.peor[0]) { const v = this.ref && f.getViewerPose(this.ref), q = v && v.transform.orientation; this.peor = [_t - this.previo, q ? Math.round(Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) * 57.3) : 0, (this.R.info.programs || []).length]; } if (this.previo && _t > this.previo && _t - this.previo < 500) this.ritmo += (Math.min(1, 1000 / (s.frameRate || 72) / (_t - this.previo)) - this.ritmo) * .02; this.previo = _t; try { this.leerManos(f); this.resolver(f); } catch (e) { console.error("manos:", e); return; } s.requestAnimationFrame(cada); }; s.requestAnimationFrame(cada); if (real) { const t0 = Date.now(), leer = (_t: number, f: any) => { if (this.sesion != s) return; try { this.leer(f, Date.now() - t0); } catch (e) { console.error("cuarto:", e); if (!this.cuartos) this.cuartos = []; } setTimeout(() => { if (this.sesion == s) s.requestAnimationFrame(leer); }, 500); }; s.requestAnimationFrame(leer); } };
      s.requestReferenceSpace("local-floor").then((e: any) => { this.ref = e; seguir(true); }, () => s.requestReferenceSpace("local").then((e: any) => { this.ref = e; seguir(false); }));
    }).catch((e: any) => { this.error = String(e && e.message || e); console.error("VR:", this.error); const n = String(e && e.name || "error"); this.avisar("no entro: " + n + " " + this.error); if (this.boton2 && this.hayCuarto) { this.boton2.disabled = false; this.boton2.style.display = ""; } this.decir("No se pudo entrar en VR (" + n + ") · reintentar", "Could not enter VR (" + n + ") · retry", true); });
  }

  /** ¿este casco le da al navegador la profundidad en vivo? Hace falta para que una persona que se mueve no quede cortada (FCA #262): el escaneo sólo tiene muebles.
   * Se pregunta una vez por navegador, porque tenerla prendida cuesta cuadros. Al server va sólo qué contestó (modo, formato y tamaño), ninguna imagen ni medida del cuarto */
  /** la profundidad en vivo, sólo en el cuarto y con gl2=1 · `usaVivo` = la obra la está usando */
  vivo: Profundidad = null; usaVivo = false; personas = pidePersonas();
  /** prender o apagar ver a la gente del cuarto. Devuelve qué decirle a quien lo tocó */
  verPersonas(si: boolean): string {
    this.personas = si; const g = guardarPersonas(si); if (!si) return "Sin personas"; if (this.vivo) return this.vivo.sirve ? "La gente del cuarto se ve entera" : "Este casco no da la distancia en vivo";
    return g ? "Listo. Salí y volvé a abrir el bosque para que se vean" : "Este navegador no deja guardarlo";
  }
  /** LOS DOS OJOS JUNTOS (mo-gl2.ts). `juntos` = lo que pidió la persona; vale desde la próxima vez que se abre la página */
  juntos = pideDosOjos();
  verJuntos(si: boolean): string { this.juntos = si; return guardarDosOjos(si) ? "Listo. Salí y volvé a abrir el bosque para " + (si ? "probarlo" : "volver a como era") : "Este navegador no deja guardarlo"; }
  /** ¿esta página los está dibujando juntos? */
  conJuntos(): boolean { const R: any = this.R; return !!R && R.capabilities.isWebGL2 && !!R.extensions.get("OVR_multiview2"); }
  /** la capa del casco suaviza los bordes y por eso no acepta que le copien una imagen hecha aparte: con los dos ojos juntos se la pide lisa, y el suavizado lo hace el lienzo de dos vistas */
  private capa(s: any) {
    const V = this.R.vr, W = window as any, X = W.XRWebGLLayer; if (!this.conJuntos() || !X) { V.setSession(s); return; }
    W.XRWebGLLayer = function (a: any, g: any) { return new X(a, g, { antialias: false }); }; try { V.setSession(s); } finally { W.XRWebGLLayer = X; } this.revisa = 6; this.suave = null;
  }
  /** RED DE SEGURIDAD: si la placa no acepta el lienzo o la copia, el casco queda a oscuras y no hay cómo tocar un botón. Se pregunta en los primeros cuadros de cada entrada; si hubo error, se apaga solo, se sale y se vuelve a abrir la página como siempre */
  private revisa = 0;
  private revisar(R: any, antes: boolean) {
    const gl = R.getContext(); if (antes) { for (let i = 0; i < 8 && gl.getError(); i++); return; }
    const e = gl.getError(); this.revisa--; if (e != gl.INVALID_OPERATION && e != gl.INVALID_FRAMEBUFFER_OPERATION) return; this.revisa = 0; this.juntos = false; guardarDosOjos(false); this.avisar("juntos=fallo " + e);
    const s = this.sesion, va = () => { if (/[?&]dos_ojos=1(&|$)/.test(window.location.search)) return; window.location.reload(); }; if (s) { s.addEventListener("end", () => setTimeout(va, 1500)); s.end().catch(() => 0); }
  }
  private suave: any = null; private avisoSuave = "";
  /** el lienzo de dos vistas, recién puesto: bordes suaves si la placa puede (OCULUS_multiview), y borrado, que si no la luz se acumula de un cuadro al otro */
  private lienzo(R: any, t: any) {
    const gl = R.getContext(), q = R.properties.get(t), c = q.__webglColorTexture; if (c && c !== this.suave) {
      this.suave = c; const x = R.extensions.get("OVR_multiview2"), m = gl.getExtension("OCULUS_multiview"), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0); let que = "lisos";
      if (m && m.framebufferTextureMultisampleMultiviewOVR && n > 1) {
        const pone = (f: (a: number, b: any) => void) => { f(gl.COLOR_ATTACHMENT0, c); f(gl.DEPTH_STENCIL_ATTACHMENT, q.__webglDepthStencilTexture); }; pone((a, b) => m.framebufferTextureMultisampleMultiviewOVR(gl.FRAMEBUFFER, a, b, 0, n, 0, t.numViews)); que = "suaves " + n;
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) != gl.FRAMEBUFFER_COMPLETE) { pone((a, b) => x.framebufferTextureMultiviewOVR(gl.FRAMEBUFFER, a, b, 0, 0, t.numViews)); que = "lisos, sin lugar"; }
      }
      que += " " + t.width + "x" + t.height; if (que != this.avisoSuave) { this.avisoSuave = que; this.avisar("juntos=" + que); }
    } R.clear();
  }
  private faltaSonda(): boolean { try { return localStorage.getItem("moProfundidad") !== "1"; } catch (e) { return false; } }
  private sondear(s: any) {
    const lee = (n: string) => { try { return String(s[n] || "-"); } catch (e) { return "no"; } }, fin = (t: string) => { if (listo) return; listo = true; try { localStorage.setItem("moProfundidad", "1"); } catch (e) { /* se vuelve a preguntar */ } this.avisar("profundidad=" + lee("depthUsage") + " " + lee("depthDataFormat") + " " + t); }; let listo = false, n = 0;
    const mira = (_t: number, f: any) => { if (this.sesion != s || listo) return; let t = ""; try { const p = this.ref && f.getViewerPose(this.ref), v = p && p.views[0]; if (!f.getDepthInformation) t = "sin funcion"; else if (v && lee("depthUsage") == "cpu-optimized") { const d = f.getDepthInformation(v); if (d) t = d.width + "x" + d.height + " escala " + d.rawValueToMeters; } else if (v) t = "sin cpu"; } catch (e) { t = "error " + String(e && e.name || e); } if (t || ++n > 300) { fin(t || "sin datos"); try { if (s.pauseDepthSensing) s.pauseDepthSensing(); } catch (e) { /* queda prendida hasta salir */ } } else s.requestAnimationFrame(mira); };
    s.requestAnimationFrame(mira);
  }
  /** en el cuarto de verdad un salto se nota mucho, porque las paredes no saltan (FCA 27-dic, #197). Mejor 72 cuadros parejos que 90 a medias, y menos detalle donde el ojo no mira */
  private parejo(s: any, real: boolean) {
    const L = s.supportedFrameRates ? Array.from(s.supportedFrameRates as any[]) : [], nada = () => 0; if (s.updateTargetFrameRate && L.indexOf(72) >= 0) { const k = s.updateTargetFrameRate(72); if (k && k.catch) k.catch(nada); }
    let n = 0; const fov = () => { if (this.sesion != s) return; const b = s.renderState && s.renderState.baseLayer; if (b && "fixedFoveation" in b) { try { b.fixedFoveation = real ? .7 : .5; } catch (e) { /* no lo da */ } } else if (!b && n++ < 20) setTimeout(fov, 100); }; setTimeout(fov, 100);
  }
  /** los planos del casco, dos veces por segundo; `cuartos` cambia sólo si el cuarto cambió (null = todavía no se sabe, [] = no hay escaneo) */
  private leer(f: any, ms: number) {
    this.crudo = this.ref ? { planos: this.partes(f, f.detectedPlanes, "planeSpace"), mallas: this.partes(f, f.detectedMeshes, "meshSpace") } : null;
    const D = f.detectedPlanes, L: any[] = []; if (this.crudo && this.guardado) this.reponer();
    if (this.repuesto) for (const p of this.crudo.planos) { const m = p.m; L.push({ que: p.q.semanticLabel, plano: p.q.orientation, y: m[13], P: p.q.polygon.map((q: any) => [m[0] * q.x + m[8] * q.z + m[12], m[2] * q.x + m[10] * q.z + m[14]]) }); }
    else if (D && this.ref) D.forEach((p: any) => { const o = f.getPose(p.planeSpace, this.ref); if (!o) return; const m = o.transform.matrix; L.push({ que: ("" + (p.semanticLabel || "")).toLowerCase(), plano: p.orientation, y: m[13], P: Array.from(p.polygon as any[]).map((q: any) => [m[0] * q.x + m[8] * q.z + m[12], m[2] * q.x + m[10] * q.z + m[14]]) }); });
    if (!L.length) { if (!this.cuartos && ms > 2500) { this.cuartos = []; this.avisar("cuartos=0 planos=0 lee=" + !!D); } return; }
    const v = f.getViewerPose(this.ref), q = v ? v.transform.position : { x: 0, z: 0 }, C = L.filter((p) => p.que == "floor" || p.que == "ceiling" || p.plano != "vertical"), k = C.map((p) => p.que + p.P.length + "," + Math.round(p.y * 5) + "," + p.P.map((a: number[]) => Math.round(a[0] * 2) + ":" + Math.round(a[1] * 2)).join("/")).sort().join(";");
    if (k == this.firma) return; const n = leerCuartos(L, [q.x, q.z]); this.firma = k; if (this.cuartos && this.cuartos.length == n.length && n.every((c, i) => Math.abs(c.area - this.cuartos[i].area) < .6)) return;   // el mismo cuarto, apenas corregido: el árbol no salta
    this.cuartos = n; this.avisar("cuartos=" + n.length + " planos=" + L.length);
  }
  /** el cuarto que la persona editó: si es esta misma casa, vale en lugar de lo que lee el casco (FCA 26-dic, #178) */
  private guardado: any[] = null; private calce: any = null; private calceK = ""; repuesto = false;
  usarCuarto(planos: any[]) { this.guardado = planos; this.calceK = ""; this.repuesto = false; this.firma = ""; }
  /** ¿el cuarto guardado es este? */
  esEste(planos: any[]): boolean { const e = !this.repuesto && this.hayEscaneo() ? this.escaneo() : null; return !!e && !!calzar(planos, e.planes); }
  private reponer() {
    const V = this.crudo.planos, k = V.length + ";" + V.filter((p: any) => p.q.semanticLabel == "floor").map((p: any) => p.m.map((n: number) => Math.round(n * 25)).join()).sort().join(";");
    if (k != this.calceK) { this.calceK = k; this.calce = calzar(this.guardado, V.map((p: any) => ({ semanticLabel: "" + (p.q.semanticLabel || ""), matrix: p.m, polygon: Array.from(p.q.polygon as any[]).map((q: any) => [q.x, q.z]) }))); this.avisar("calce=" + (this.calce ? this.calce.bien + "/" + this.calce.de + " " + this.calce.error.toFixed(3) : "no")); }
    this.repuesto = !!this.calce; if (this.calce) this.crudo.planos = this.guardado.map((p) => ({ q: { semanticLabel: p.semanticLabel, orientation: p.orientation, polygon: p.polygon.map((q: number[]) => ({ x: q[0], z: q[1] })) }, m: por(this.calce.m, p.matrix) }));
  }
  /** lo último que leyó el casco, tal cual: qué es cada parte, su lugar en el cuarto y su forma */
  private crudo: any = null;
  private partes(f: any, D: any, e: string): any[] { const L: any[] = []; if (D) D.forEach((q: any) => { const o = f.getPose(q[e], this.ref); if (o) L.push({ q, m: Array.from(o.transform.matrix as any[]).map((n: number) => +n.toFixed(5)) }); }); return L; }
  hayEscaneo(): boolean { return this.real && !!this.crudo && !!(this.crudo.planos.length || this.crudo.mallas.length); }
  /** el cuarto listo para guardar. Las mallas van en base64 (Float32 y Uint32): son miles de puntos */
  escaneo(): any {
    if (!this.hayEscaneo()) return null; const b64 = (A: any) => { const u = new Uint8Array(A.buffer, A.byteOffset, A.byteLength); let t = ""; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 8192))); return btoa(t); };
    return { planes: this.crudo.planos.map((p: any) => ({ semanticLabel: "" + (p.q.semanticLabel || ""), orientation: "" + (p.q.orientation || ""), matrix: p.m, polygon: Array.from(p.q.polygon as any[]).map((v: any) => [+v.x.toFixed(4), +v.z.toFixed(4)]) })).filter((p: any) => p.polygon.length > 2),
      meshes: this.crudo.mallas.filter((p: any) => p.q.vertices && p.q.vertices.length && p.q.indices && p.q.indices.length).map((p: any) => ({ semanticLabel: "" + (p.q.semanticLabel || ""), matrix: p.m, v: b64(new Float32Array(p.q.vertices)), i: b64(new Uint32Array(p.q.indices)) })) };
  }
  puedeEscanear(): boolean { return this.real && !!this.sesion && typeof this.sesion.initiateRoomCapture == "function"; }
  escanear(): Promise<any> { return this.sesion.initiateRoomCapture().then(() => { this.firma = ""; }); }
  /** sobre la habitación, lo que brilla sólo suma luz: si además escribiera su opacidad, cada hilo taparía el cuarto con negro */
  private ultima: any = null;
  private sumar(escena: any, si: boolean) {
    if (escena) escena.traverse((o: any) => { const m = o.material; if (!m || (si ? m.blending != THREE.AdditiveBlending : !m.userData.moLuz)) return; if (si) { m.userData.moLuz = 1; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; } else { m.userData.moLuz = 0; m.blending = THREE.AdditiveBlending; } });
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
  /** Los controles, en el cuarto (sin contar dónde está parado): cabeza x, z y hacia dónde mira; palancas; `giro` de a pasos y `gira` = la palanca derecha tal cual (-1 a 1); `fino` = cuánto pesa la izquierda; `gatillo` = mano que
   *  apretó desde el último cuadro (0 derecha o única, 1 izquierda, -1 ninguna). Se llama UNA vez por cuadro. */
  tecla = false; private teclaAntes = false; /** B (derecha) o Y (izquierda) */ teclaB = false; private teclaBAntes = false;
  mando(fino = 1): { x: number, z: number, mira: number, avanza: number, lado: number, giro: number, gira: number, gatillo: number, /** sólo la palanca derecha, adelante = 1 (ya está sumada en `avanza`) */ sube: number } {
    const e = this.cabeza(this.R.vr.getCamera(this.camara)).elements, m = { x: e[12], z: e[14], mira: Math.atan2(e[8], e[10]), avanza: 0, lado: 0, giro: 0, gira: 0, gatillo: this.gatillo, sube: 0 }, k = (v: number) => Math.abs(v) < .15 ? 0 : v; let g = 0, ax = false, by = false; this.gatillo = -1;
    for (const f of Array.from(this.sesion.inputSources || []) as any[]) {
      const a = f.gamepad && f.gamepad.axes, bt = f.gamepad && f.gamepad.buttons; if (bt && bt.length > 4 && bt[4].pressed) ax = true; if (bt && bt.length > 5 && bt[5].pressed) by = true; if (!a || a.length < 2) continue; const n = a.length > 3 ? 2 : 0; const izq = f.handedness == "left"; m.avanza -= k(a[n + 1]) * (izq ? fino : 1);
      if (izq) m.lado += k(a[n]) * fino; else { g = a[n]; m.sube = -k(a[n + 1]); }
    }
    m.gira = k(g); if (Math.abs(g) < .3) this.armada = true; else if (Math.abs(g) > .7 && this.armada) { this.armada = false; m.giro = g > 0 ? -Math.PI / 6 : Math.PI / 6; }
    this.tecla = ax && !this.teclaAntes; this.teclaAntes = ax; this.teclaB = by && !this.teclaBAntes; this.teclaBAntes = by;   // A (derecha) o X (izquierda): cierto sólo en el cuadro en que se aprieta
    return m;
  }
  /** qué informa el casco en cada mano (control, mano o nada): se avisa cada vez que cambia */
  private queHay = "";
  private leerManos(f: any) {
    const L: any[] = Array.from(this.sesion.inputSources || []), k: string[] = []; this.manos.forEach((h, i) => {
      const s = L.filter((q) => q.targetRayMode == "tracked-pointer" && (q.handedness == "left") == (i == 1))[0]; k.push(s ? s.hand ? "mano" : "control" : "nada"); if (s && s.hand && this.ref) h.z.leer(f, s.hand, this.ref, true); else h.z.apagar(); h.e.visible = h.h.visible = !h.z.visible;
    });
    const t = "der:" + k[0] + ",izq:" + k[1]; if (t != this.queHay) { this.queHay = t; this.avisar("manos=" + t); }
  }
  /** la mano `i` si el casco la ve sin control: punta del índice, muñeca y hacia dónde mira la palma, en el mundo */
  mano(i: number): any { const z = this.manos[i].z; if (!z.visible) return null; const m = this.rig.matrixWorld; return { punta: z.punta.clone().applyMatrix4(m), muneca: z.muneca.clone().applyMatrix4(m), palma: z.palma.clone().transformDirection(m) }; }
  /** el rayo de cada mano en el mundo (null si ese control no está); `largo(i, metros)` lo estira hasta lo que toca */
  rayos(): any[] { return this.manos.map((h) => h.c.visible ? { de: new THREE.Vector3().setFromMatrixPosition(h.c.matrixWorld), hacia: new THREE.Vector3(0, 0, -1).transformDirection(h.c.matrixWorld) } : null); }
  /** dónde está y cómo está girado el control de la mano `i`, en el mundo (null si no está) */
  control(i: number): any { const c = this.manos[i].c; return c.visible ? c.matrixWorld.clone() : null; }
  /** un golpecito en el control de esa mano, si vibra */
  pulso(i: number) { for (const f of Array.from((this.sesion && this.sesion.inputSources) || []) as any[]) if ((f.handedness == "left") == (i == 1)) { const v = f.gamepad && f.gamepad.hapticActuators && f.gamepad.hapticActuators[0]; if (v && v.pulse) { const k = v.pulse(.5, 30); if (k && k.catch) k.catch(() => 0); } } }
  /** cuánta resolución se usa, de .5 a 1: la baja quien dibuja si el casco no llega (bosque3d-vivero.ts). Se pide por cuadro, sin cortar la sesión · `calculo` = milisegundos de procesador por cuadro: si son pocos y no llega, frena la placa */
  nitidez = 1; calculo = 0; puedeNitidez = false; private inicio = 0;
  private resolver(f: any) {
    const P = this.ref && f.getViewerPose ? f.getViewerPose(this.ref) : null; if (!P) return; for (const v of P.views) if (v.requestViewportScale) { this.puedeNitidez = true; const k = Math.max(.5, Math.min(1, this.nitidez)); v.requestViewportScale(this.conJuntos() ? Math.round(k * 10) / 10 : k); /* juntos: de a escalones, que cada tamaño nuevo rehace el lienzo */ }
  }
  /** al empezar cada cuadro; `dibujar` lo cierra */
  empieza() { this.inicio = performance.now(); }
  largo(i: number, metros: number, toca: boolean) { const h = this.manos[i]; if (h) { h.l.scale.z = metros; h.l.material.opacity = toca ? 1 : .35; } }

  /** después de moConsole.Draw: el mismo cuadro, ahora para los dos ojos */
  dibujar() {
    const R = this.R; if (!this.presente()) return; const fin = () => { if (this.inicio) this.calculo += (performance.now() - this.inicio - this.calculo) * .05; };
    const L = this.lugar; this.lugar = null; if (L) { this.pasar(L, this.camara2); fin(); return; }
    const t = this.RM.m_RendererTarget, a = t.width / t.height; if (!this.malla || Math.abs(a - this.aspecto) > .001) this.armar(a);
    const m = this.malla.material as THREE.MeshBasicMaterial; if (m.map != t.texture) { m.map = t.texture; m.needsUpdate = true; }
    if (this.centrar) {
      const c = R.vr.getCamera(this.camara), d = new THREE.Vector3(); this.malla.position.setFromMatrixPosition(c.matrixWorld);
      d.set(0, 0, -1).transformDirection(c.matrixWorld); this.malla.rotation.set(0, Math.atan2(-d.x, -d.z), 0); this.centrar = false;
    }
    this.pasar(this.escena, this.camara);
  }

  private pasar(escena: any, camara: any) {
    const R = this.R; R.setRenderTarget(null); if (this.real) { this.sumar(this.ultima = escena, true); R.setClearColor(0x000000, Math.max(0, Math.min(1, this.penumbra))); } else R.setClearColor(0x000000, 1); R.clear(); R.vr.enabled = true;
    this.unaVez(R); const red = this.revisa > 0; if (red) this.revisar(R, true); this.ojos = true; this.previa = null; try { R.render(escena, camara); this.cuadros++; const q = R.info.render; this.lleva[0] = q.calls; this.lleva[1] = q.triangles * 3 + q.lines * 2 + q.points; } finally { this.ojos = false; this.previa = null; if (this.conJuntos()) { const gl: any = R.getContext(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); if (red) this.revisar(R, false); } R.vr.enabled = false; R.setClearColor(0x000000, 0); }
  }
  /** lo que se le mandó a la placa en el último cuadro, para el informe: dibujos y miles de vértices, sumando los dos ojos (con los ojos juntos va una vez) */
  private lleva = [0, 0]; private peso(): string { return " dibujos " + this.lleva[0] + " vertices " + Math.round(this.lleva[1] / 1000) + "k" + (this.conJuntos() ? " juntos" : ""); }
  private ojos = false; private previa: any = null; private cambiado: any = null;
  /** el motor manda todos los valores de cada dibujo una vez por ojo, aunque entre un ojo y el otro sólo cambie la cámara. Cuando el segundo ojo dibuja lo mismo que recién dibujó el primero, esos valores ya están en la placa: se le da una lista vacía. Lo que se prepara distinto para cada ojo (`onBeforeRender` propio) y lo que usa las luces del motor siguen como siempre. `una_vez` false = como antes */
  una_vez = true;
  private unaVez(R: any) {
    if (this.cambiado === R || !R.properties) return; this.cambiado = R; const o = R.renderBufferDirect, NADA: any[] = [], dos = this.conJuntos(), LO = ["program", "shader", "uniformsList", "fog", "environment", "lightsStateVersion", "numClippingPlanes", "numIntersection", "needsLights", "receiveShadow"];
    if (dos) { const st = R.setRenderTarget; R.setRenderTarget = (t: any, a: any, b: any) => { st.call(R, t, a, b); if (t && t.isWebGLMultiviewRenderTarget) this.lienzo(R, t); }; }
    /* cada material guarda un solo programa, de una vista o de dos, y el motor no lo cambia al pasar de la pantalla al casco: se guardan los dos */
    const variante = (m: any) => { const t = R.getRenderTarget(), v = t && t.isWebGLMultiviewRenderTarget ? t.numViews : 0, q = R.properties.get(m); if (m.needsUpdate) q.moVistas = null; const y = q.program ? q.program.numMultiviewViews || 0 : v; if (y == v) return; const G = q.moVistas || (q.moVistas = {}), a: any = {}; for (const k of LO) a[k] = q[k]; if (!m.needsUpdate) G[y] = a; const b = G[v]; if (b) for (const k of LO) q[k] = b[k]; else { if (G[y]) q.program.usedTimes++; /* compilar la otra suelta a ésta: que no la borre */ m.needsUpdate = true; } };
    R.renderBufferDirect = (c: any, f: any, g: any, m: any, ob: any, gr: any) => {
      if (dos) variante(m); const p = this.previa; let q: any = null, l: any = null;
      if (this.ojos && this.una_vez) { if (p && p[0] === ob && p[1] === m && p[2] === gr && p[3] !== c && m.isShaderMaterial && !m.lights && !m.needsUpdate && !Object.prototype.hasOwnProperty.call(ob, "onBeforeRender")) { q = R.properties.get(m); l = q.uniformsList; if (l) q.uniformsList = NADA; } if (p) { p[0] = ob; p[1] = m; p[2] = gr; p[3] = c; } else this.previa = [ob, m, gr, c]; }
      try { o.call(R, c, f, g, m, ob, gr); } finally { if (l) q.uniformsList = l; }
    };
  }
}
