import * as THREE from "three";
import { azar } from "./bosque3d-arbol";

/**
 * Lo que se maneja DENTRO del casco en «Entrar al Forest» (FCA 26-dic-2026):
 *  MESA: Todo / Abeja / Comentar, siempre a mano (a la altura de la cintura; gira con quien mira). Se apunta y se aprieta el gatillo.
 *  COMENTAR: foto de lo que se tiene enfrente + voz + dibujo con el gatillo sobre la foto. Se guarda como un comentario más del Studio
 *    (rutas de odoo_moldeo_editable). «Comentar» sale sólo si el servidor deja comentar a esa persona.
 *  ABEJAS: vuelan a distintas alturas; si se las mira van más lento, y con el gatillo sobre una se entra a la mirada abeja (y se vuelve).
 * El micrófono se pide al comentar y se suelta siempre: al enviar, al cancelar, a los 3 minutos o al salir del casco.
 */
const RUTA = "/my/studio/forest", SECCION = "forest.vr", MAXSEG = 180, FW = 1200, FH = 900, FUENTE = "px system-ui, 'DejaVu Sans', sans-serif";
const mmss = (s: number) => Math.floor(s / 60) + ":" + ("0" + Math.floor(s % 60)).slice(-2);

/** ruta json de Odoo */
function llamar(ruta: string, params: any): Promise<any> {
  return fetch(ruta, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", method: "call", params }) })
    .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((j) => { if (j.error) throw new Error((j.error.data && j.error.data.message) || j.error.message || "error"); if (j.result && j.result.error) throw new Error(j.result.error); return j.result; });
}

/** grabadora: igual que mo_voice.js del módulo (webm, mp4 u ogg, 48 kb/s) */
class Voz {
  private rec: any = null; private corriente: any = null; private trozos: any[] = []; private t0 = 0; private fin: Promise<number> = null; private anulada = false; estado = "pidiendo"; largo = 0;
  constructor() {
    const md = (navigator as any).mediaDevices, MR = (window as any).MediaRecorder; if (!md || !md.getUserMedia || !MR) { this.estado = "sin"; return; }
    md.getUserMedia({ audio: true }).then((s: any) => {
      this.corriente = s; if (this.anulada) { this.soltar(); return; }
      const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].filter((t) => MR.isTypeSupported(t))[0];
      this.rec = new MR(s, Object.assign({ audioBitsPerSecond: 48000 }, tipo ? { mimeType: tipo } : {})); this.rec.ondataavailable = (e: any) => { if (e.data.size) this.trozos.push(e.data); };
      this.fin = new Promise((listo) => { this.rec.onstop = () => { this.largo = this.segundos(); this.soltar(); this.estado = "lista"; listo(Math.max(1, Math.round(this.largo))); }; });
      this.t0 = performance.now(); this.rec.start(1000); this.estado = "graba";
    }).catch((e: any) => { this.soltar(); this.estado = e && e.name == "NotAllowedError" ? "negado" : "sin"; });
  }
  private soltar() { if (this.corriente) this.corriente.getTracks().forEach((t: any) => t.stop()); this.corriente = null; }
  segundos(): number { return this.estado == "graba" ? (performance.now() - this.t0) / 1000 : this.largo; }
  parar() { if (this.rec && this.rec.state != "inactive") this.rec.stop(); }
  cancelar() { this.anulada = true; this.parar(); this.soltar(); }
  datos(): Promise<any> {
    if (!this.fin) { this.cancelar(); return Promise.resolve(null); } this.parar();
    return this.fin.then((secs) => new Promise((si, no) => { const b = new Blob(this.trozos, { type: this.rec.mimeType }); if (!b.size) { si(null); return; } const r = new FileReader(); r.onload = () => si({ kind: "audio", data: r.result, secs }); r.onerror = () => no(r.error); r.readAsDataURL(b); }));
  }
}

/** una fila de botones (o un texto) en un plano del mundo */
class Fila {
  malla: any; cajas: any[] = []; private cv = document.createElement("canvas"); private tex: any; private clave = "";
  constructor(private metros: number) {
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.malla.renderOrder = 22; this.malla.frustumCulled = false;
  }
  /** B: [{ id, t, on, rojo }]; `sobre` = id apuntado */
  pintar(B: any[], sobre: any[]) {
    const k = JSON.stringify([B, sobre]); if (k == this.clave) return; this.clave = k;
    const c = this.cv.getContext("2d"), H = 132, f = "600 44" + FUENTE; c.font = f; let x = 10; this.cajas = B.map((b) => { const w = Math.ceil(c.measureText(b.t).width) + (b.id ? 76 : 40), q = { id: b.id, x, w }; x += w + 14; return q; });
    this.cv.width = x - 4; this.cv.height = H; const W = this.cv.width; c.textBaseline = "middle";
    B.forEach((b, i) => {
      const q = this.cajas[i], y = 10, h = H - 20, r = b.id ? h / 2 : 18, ap = b.id && sobre.indexOf(b.id) >= 0; c.beginPath(); c.moveTo(q.x + r, y); c.arcTo(q.x + q.w, y, q.x + q.w, y + h, r); c.arcTo(q.x + q.w, y + h, q.x, y + h, r); c.arcTo(q.x, y + h, q.x, y, r); c.arcTo(q.x, y, q.x + q.w, y, r); c.closePath();
      c.fillStyle = b.on ? "#e8f7c8" : ap ? "#1f4a47" : "#0b151b"; c.fill(); if (b.id) { c.lineWidth = ap ? 7 : 3; c.strokeStyle = ap ? "#8ff0d8" : "#2f5a58"; c.stroke(); }
      c.font = f; c.fillStyle = b.on ? "#10200a" : b.rojo ? "#ffb3a4" : "#eef9f6"; c.fillText(b.t, q.x + (q.w - c.measureText(b.t).width) / 2, H / 2 + 2);
    });
    this.medir(); this.tex.needsUpdate = true;
  }
  medir() { this.malla.scale.set(this.metros * this.cv.width / 1000, this.metros * this.cv.height / 1000, 1); }
  en(uv: any): string { const x = uv.x * this.cv.width, q = this.cajas.filter((c) => c.id && x >= c.x && x <= c.x + c.w)[0]; return q ? q.id : ""; }
}

/** cuerpo de anillos (franjas ámbar y tierra) y dos pares de alas, todo línea */
function abeja(n: number): any {
  const r = azar(n * 71 + 9), G: any = new THREE.Group(), P: number[] = [], C: number[] = [], lin = (p: number[], c: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(c), 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: THREE.VertexColors, transparent: true, depthTest: false, depthWrite: false })); l.renderOrder = 12; l.frustumCulled = false; return l; };
  const anillo = (z: number, a: number, col: number[]) => { for (let i = 0; i < 18; i++) for (const j of [i, i + 1]) { const q = j / 18 * 6.2832; P.push(Math.cos(q) * a, Math.sin(q) * a * .92, z + (r() - .5) * .006); C.push(...col); } };
  for (let i = 0; i < 44; i++) { const u = i / 43, a = .20 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .94 + .05)), .65), f = Math.floor(u * 6.99) % 2; anillo(-.42 + u * .56, a, f ? [.36, .22, .10] : [1, .72, .18]); }   // abdomen
  for (let i = 0; i < 18; i++) { const u = i / 17; anillo(.13 + u * .24, .17 * Math.sqrt(Math.max(.05, 1 - Math.pow(2 * u - 1, 2))), [.80, .55, .22]); }   // tórax
  for (let i = 0; i < 12; i++) { const u = i / 11; anillo(.36 + u * .15, .11 * Math.sqrt(Math.max(.05, 1 - Math.pow(2 * u - 1, 2))), [.55, .36, .16]); }   // cabeza
  for (const s of [-1, 1]) { P.push(s * .04, .06, .48, s * .10, .16, .62); C.push(.9, .7, .4, .9, .7, .4); }
  G.add(lin(P, C)); G.userData.alas = [-1, 1].map((s) => {
    const p: number[] = [], c: number[] = []; for (const [largo, ancho, z] of [[.62, .16, .22], [.42, .12, .06]]) for (let k = 1; k <= 7; k++) for (let i = 0; i < 20; i++) for (const j of [i, i + 1]) { const a = j / 20 * 6.2832, e = k / 7; p.push(s * largo * (1 - Math.cos(a)) / 2 * (.35 + .65 * e), 0, z - .12 * (1 - Math.cos(a)) / 2 + Math.sin(a) * ancho * e); c.push(.62, .86, .84); }
    const w = lin(p, c); w.position.set(s * .06, .14, 0); G.add(w); return w; });
  return G;
}

export class BosqueVR {
  private G: any = new THREE.Group(); private mesa = new Fila(.50); private pie = new Fila(.80); private foto: any = null; private marco: any = null; private abejas: any[] = []; private rot: any = null;
  private rumbo: number = null; private sobre: any[] = [null, null]; private pagina: any = null; private consulta = 0;
  private com: any = null; private pedirFoto = false; private aviso: any = null; private camFoto = new THREE.PerspectiveCamera(70, FW / FH, .05, 1000); private rayo3 = new THREE.Raycaster(); private hubo = false; private saliendo = 0; private usado = false;

  /** B = el efecto bosque3d */
  constructor(private B: any) { this.G.add(this.mesa.malla); this.G.add(this.pie.malla); this.pie.malla.visible = false; }

  /** ¿el servidor deja comentar a esta persona? Se pregunta una vez, sólo donde hay casco */
  private preguntar(vr: any) {
    if (this.consulta) return; this.consulta = 1; if (window.location.search.indexOf("vr_boton=auto") < 0) return;
    llamar("/moldeo/editable/ui/page", { path: RUTA, sections: [{ key: SECCION, label: "Adentro del Forest, con el casco" }] }).then((p) => { if (p && p.id) { this.pagina = p; if (vr.pedirMicrofono) vr.pedirMicrofono(); } }, () => { /* no puede comentar: no se ofrece */ });
  }
  /** cada cuadro, también fuera del casco (barato): deja lista la pregunta y suelta todo al salir */
  siempre(vr: any, dentro: boolean) {
    if (vr && vr.casco) this.preguntar(vr);
    if (!dentro && this.hubo) { this.hubo = false; this.saliendo = 0; this.cerrarComentario(); this.aviso = null; if (this.G.parent) this.G.parent.remove(this.G); this.rumbo = null; this.sobre = [null, null]; }
  }

  // ------------------------------------------------------------ gatillo y rayos
  /** ¿el rayo de la mano `i` toca algo de esta interfaz? */
  rayo(vr: any, i: number, q: any): boolean {
    this.sobre[i] = null; if (!this.G.parent) return false; this.rayo3.set(q.de, q.hacia);
    const toca = (m: any) => m && m.visible ? this.rayo3.intersectObject(m)[0] : null, fila = this.com ? this.pie : this.mesa, a = toca(fila.malla);
    if (a) { this.sobre[i] = { id: fila.en(a.uv) }; vr.largo(i, a.distance, !!this.sobre[i].id); return true; }
    const f = this.com && toca(this.foto); if (f) { this.sobre[i] = { uv: f.uv }; vr.largo(i, f.distance, true); return true; }
    if (this.com) { vr.largo(i, 3, false); return true; }
    let m = .10, k: any = null; for (const b of this.abejas) { const v = b.o.position.clone().sub(q.de), g = v.angleTo(q.hacia); if (g < Math.max(m, .16 / v.length())) { m = Math.min(m, g); k = b; } }
    if (k) { this.sobre[i] = { abeja: k }; vr.largo(i, k.o.position.distanceTo(q.de), true); return true; } return false;
  }
  /** gatillo de la mano `i`; true = era para esta interfaz (no se salta ni se abre nada más) */
  tocar(i: number): boolean {
    const s = this.sobre[i]; if (this.com) { if (s && s.id) this.hacer(s.id); return true; }
    if (!s) return false; if (s.abeja) this.B.ponerMirada(this.B.mirada ? 0 : 1); else if (s.id) this.hacer(s.id); return true;
  }
  private hacer(id: string) {
    this.usado = true; const c = this.com;
    if (id == "salir") { this.saliendo = performance.now() + 15000; return; } if (id == "quedarme") { this.saliendo = 0; return; }
    if (id == "si-salir") { this.saliendo = 0; const v = (window as any).moSalidaVR; if (v && v.sesion) v.sesion.end().catch((e: any) => console.error("bosque VR:", e)); return; }
    if (id == "todo") this.B.ponerMirada(0); else if (id == "abeja") this.B.ponerMirada(1);
    else if (id == "comentar") { if (!this.aviso || this.aviso.fin) this.pedirFoto = true; }
    else if (!c || c.envia) return;
    else if (id == "cancelar") this.cerrarComentario();
    else if (id == "borrar") { c.trazos = []; c.sucio = true; }
    else if (id == "enviar") this.enviar(c);
  }

  // ------------------------------------------------------------ comentar
  private tomar() {
    this.pedirFoto = false; const B = this.B, R: any = B.RM.m_Renderer, vr = (window as any).moSalidaVR, cam = this.camFoto, K = 1.5, w = FW * K, h = FH * K;
    const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter }), antes = R.getRenderTarget(), px = B.un.px.value, fino = B.un.fino.value, rig = vr.rig, buf = new Uint8Array(w * h * 4);
    cam.position.copy(B.cam.position); cam.quaternion.copy(B.cam.quaternion); cam.updateMatrixWorld(true); this.G.visible = rig.visible = false; B.un.px.value = h / 900; B.un.fino.value = 1;
    try { R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear(); R.render(B.Scene, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, buf); }
    finally { R.setRenderTarget(antes); R.setClearColor(0x000000, 0); this.G.visible = rig.visible = true; B.un.px.value = px; B.un.fino.value = fino; rt.dispose(); }
    const cv = document.createElement("canvas"), t = document.createElement("canvas"); cv.width = w; cv.height = h; t.width = FW; t.height = FH; const x = cv.getContext("2d"), im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0);
    const tex = new THREE.CanvasTexture(t); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    const m: any = this.foto = new THREE.Mesh(new THREE.PlaneBufferGeometry(1.24, .93), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 21; m.frustumCulled = false;
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), a = Math.atan2(-d.x, -d.z), p = cam.position; m.position.set(p.x - Math.sin(a) * 1.35, p.y - .02, p.z - Math.cos(a) * 1.35); m.rotation.y = a; this.G.add(m);
    // marco: separa la foto del bosque que sigue atrás
    const k: any = this.marco = new THREE.Mesh(new THREE.PlaneBufferGeometry(1.28, .97), new THREE.MeshBasicMaterial({ color: 0x8ff0d8, transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); k.renderOrder = 20.5; k.frustumCulled = false; k.position.copy(m.position); k.rotation.copy(m.rotation); this.G.add(k);
    const q = this.pie.malla; q.position.set(p.x - Math.sin(a) * 1.30, p.y - .60, p.z - Math.cos(a) * 1.30); q.rotation.set(-.35, a, 0, "YXZ");
    this.com = { fondo: cv, t, tex, trazos: [], mano: [null, null], sucio: true, voz: new Voz(), envia: false, error: "", lugar: this.lugar(p, d) }; B.cerrar3D();
  }
  /** qué se tenía enfrente, en palabras: la página sola no alcanza para ubicar un comentario hecho adentro */
  private lugar(p: any, d: any): string {
    let m: any = null, mg = .5, c: any = null, mc = 1e9; const v = new THREE.Vector3();
    for (const o of this.B.T) { if (!o.A) continue; const l = Math.hypot(o.x - p.x, o.z - p.z); if (l < mc) { mc = l; c = o; } v.set(o.x - p.x, 0, o.z - p.z); const g = v.angleTo(new THREE.Vector3(d.x, 0, d.z)) * (1 + l * .02); if (g < mg) { mg = g; m = o; } }
    const o = m || c; return "Adentro del Forest, con el casco" + (o ? (m ? " · mirando a «" : " · cerca de «") + o.d.nombre + "»" : "") + (this.B.mirada ? " · modo abeja" : "");
  }
  private pintarFoto(c: any) {
    const x = c.t.getContext("2d"); x.drawImage(c.fondo, 0, 0, FW, FH); x.lineJoin = x.lineCap = "round";
    for (const [col, an] of [["rgba(4,7,11,.75)", 17], ["#ff6a4d", 9]] as any[]) { x.strokeStyle = col; x.lineWidth = an; for (const L of c.trazos) { x.beginPath(); L.forEach((p: number[], i: number) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); if (L.length == 1) x.lineTo(L[0][0] + .1, L[0][1]); x.stroke(); } }
    c.tex.needsUpdate = true; c.sucio = false;
  }
  private dibujarSobre(vr: any, c: any) {
    for (let i = 0; i < 2; i++) {
      const s = this.sobre[i], uv = vr.apretado[i] && s && s.uv && !c.envia ? s.uv : null; if (!uv) { c.mano[i] = null; continue; }
      const p = [uv.x * FW, (1 - uv.y) * FH]; let L = c.mano[i]; if (!L) { L = c.mano[i] = []; c.trazos.push(L); } const u = L[L.length - 1]; if (!u || Math.hypot(u[0] - p[0], u[1] - p[1]) > 4) { L.push(p); c.sucio = true; }
    }
  }
  private enviar(c: any) {
    c.envia = true; c.error = ""; this.pintarFoto(c); const foto = { kind: "capture", data: c.t.toDataURL("image/jpeg", .88) };
    c.audio = c.audio || c.voz.datos();
    c.audio.catch((): any => null).then((voz: any) => llamar("/moldeo/editable/comment/create", { model: this.pagina.model, res_id: this.pagina.id, param: SECCION, body: "", quote: c.lugar, url: RUTA, client_info: FW + "\u00d7" + FH, media: voz ? [foto, voz] : [foto] }))
      .then(() => { if (this.com == c) this.cerrarComentario(); this.aviso = { t: "Comentario enviado", hasta: performance.now() + 3500 }; }, (e: any) => { console.error("bosque VR:", e); c.envia = false; c.error = "No se pudo enviar"; });
  }
  private cerrarComentario() {
    const c = this.com; this.pedirFoto = false; if (!c) return; this.com = null; c.voz.cancelar(); this.pie.malla.visible = false;
    this.G.remove(this.marco); this.marco.geometry.dispose(); this.marco.material.dispose(); this.marco = null; this.G.remove(this.foto); this.foto.geometry.dispose(); this.foto.material.dispose(); c.tex.dispose(); this.foto = null; this.sobre = [null, null];
  }

  // ------------------------------------------------------------ cada cuadro en el casco (la cámara del efecto ya es la cabeza)
  cuadro(vr: any, dt: number, now: number) {
    const B = this.B, p = B.cam.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion), hay = !!(B.datos && (B.datos.sueltas || B.datos.arboles.some((a: any) => a.senales)));
    this.hubo = true; if (this.G.parent != B.Scene) B.Scene.add(this.G);
    if (this.pedirFoto) try { this.tomar(); } catch (e) { console.error("bosque VR:", e); this.aviso = { t: "No se pudo tomar la foto", hasta: now + 3500 }; }
    const c = this.com, ids = this.sobre.map((s) => s && s.id).filter((s) => s);
    // la mesa: a la altura de la cintura, se ve al bajar la mirada (FCA 26-dic); los avisos salen un momento adelante. Acompaña el giro recién cuando quedó a un costado
    const mira = Math.atan2(-d.x, -d.z); if (Math.hypot(d.x, d.z) > .3) { if (this.rumbo === null) this.rumbo = mira; let e = Math.atan2(Math.sin(mira - this.rumbo), Math.cos(mira - this.rumbo)); if (Math.abs(e) > .6) this.rumbo += (e - Math.sign(e) * .45) * (1 - Math.exp(-dt * 5)); }
    const m = this.mesa.malla, r = this.rumbo || 0; m.visible = !c; if (this.aviso && now > this.aviso.hasta) this.aviso = null; if (this.saliendo && now > this.saliendo) this.saliendo = 0;
    const le = this.aviso ? 1.0 : .48, ba = this.aviso ? .30 : .62; m.position.set(p.x - Math.sin(r) * le, p.y - ba, p.z - Math.cos(r) * le); m.rotation.set(-Math.atan2(ba, le), r, 0, "YXZ");
    const sin = B.flores.reduce((t: number, f: any) => t + f.sin, 0), L: any[] = this.aviso ? [{ id: "", t: this.aviso.t }] : this.saliendo ? [{ id: "", t: "¿Salir del Forest?" }, { id: "si-salir", t: "Sí, salir" }, { id: "quedarme", t: "Quedarme", on: true }] : [], menu = !this.aviso && !this.saliendo;
    if (hay && menu) L.push({ id: "todo", t: "Todo", on: !B.mirada }, { id: "abeja", t: "Abeja" + (sin ? " · " + sin : ""), on: !!B.mirada }); if (this.pagina && menu) L.push({ id: "comentar", t: "Comentar" }); if (menu) L.push({ id: "salir", t: "Salir" });
    if (!L.length) m.visible = false; else if (!c) this.mesa.pintar(L, ids);
    if (c) {
      this.dibujarSobre(vr, c); if (c.sucio) this.pintarFoto(c); const v = c.voz, s = v.segundos(); if (v.estado == "graba" && s >= MAXSEG) v.parar();
      const t = c.envia ? "Enviando…" : c.error ? c.error : v.estado == "graba" ? "● " + mmss(s) + (c.trazos.length ? "" : "  Hablá y dibujá con el gatillo") : v.estado == "lista" ? "Audio " + mmss(s) : v.estado == "pidiendo" ? "Pidiendo el micrófono…" : "Sin micrófono: va la foto";
      const F: any[] = [{ id: "", t, rojo: v.estado == "graba" || !!c.error }]; if (!c.envia) { F.push({ id: "enviar", t: c.error ? "Reintentar" : "Enviar", on: true }); if (c.trazos.length) F.push({ id: "borrar", t: "Borrar dibujo" }); F.push({ id: "cancelar", t: "Cancelar" }); }
      this.pie.malla.visible = true; this.pie.pintar(F, ids);
    }
    this.volar(hay && !c, p, d, dt, now);
  }
  /** el cartel se lee igual de cerca que de lejos */
  private escalaRot(l: number): number { return Math.max(1, l * .9); }
  private volar(hay: boolean, p: any, d: any, dt: number, now: number) {
    if (hay && !this.abejas.length) for (let i = 0; i < 5; i++) { const o = abeja(i), r = azar(i * 37 + 5); this.G.add(o); this.abejas.push({ o, a: i * 1.2566 + r() * .5, rad: 2.2 + r() * 2.4, y: [3.3, 3.8, 4.5, 3.5, 4.1][i], w: (.16 + r() * .10) * (i % 2 ? -1 : 1), f: r() * 6, ve: 1, x: p.x, z: p.z, t: 0 }); }
    if (!this.rot && this.abejas.length) { this.rot = new Fila(.45); this.G.add(this.rot.malla); }
    let vista: any = null, mejor = 1; const v = new THREE.Vector3();
    for (const b of this.abejas) {
      b.o.visible = hay; if (!hay) continue; const l = v.copy(b.o.position).sub(p).length(), g = v.angleTo(d), ap = this.sobre.some((s) => s && s.abeja == b), mirada = b.t > 0 && (ap || g < (b.ve < .6 ? .20 : .13)); if (mirada && g < mejor) { mejor = ap ? 0 : g; vista = b; }
      b.ve += ((mirada ? .07 : 1) - b.ve) * (1 - Math.exp(-dt * (mirada ? 5 : 1.2))); b.t += dt * b.ve; const k = 1 - Math.exp(-dt * .5); b.x += (p.x - b.x) * k * b.ve; b.z += (p.z - b.z) * k * b.ve;
      const q = b.a + b.t * b.w, rr = b.rad + .5 * Math.sin(b.t * .43 + b.f), x = b.x + Math.cos(q) * rr, z = b.z + Math.sin(q) * rr, y = this.B.alto(x, z) + b.y + .22 * Math.sin(b.t * .9 + b.f) + .05 * Math.sin(b.t * 3.1); v.set(x, y, z);
      const s = Math.sign(b.w); b.o.position.copy(v); b.o.rotation.set(0, Math.atan2(-Math.sin(q) * s, Math.cos(q) * s), 0); b.o.scale.setScalar(.30 * (ap ? 1.25 : 1)); const al = .25 + .75 * Math.sin(now * .001 * (18 + 60 * b.ve) + b.f); b.o.userData.alas.forEach((w: any, i: number) => w.rotation.z = (i ? 1 : -1) * al);
    }
    if (this.rot) { const m = this.rot.malla; m.visible = !!vista; if (vista) { this.rot.pintar([{ id: "", t: B_T(this.B.mirada) }], []); this.rot.medir(); m.position.copy(vista.o.position); m.position.y -= .26; m.rotation.set(0, Math.atan2(p.x - m.position.x, p.z - m.position.z), 0); m.scale.multiplyScalar(this.escalaRot(m.position.distanceTo(p))); } }
  }
}
const B_T = (mirada: number) => mirada ? "Gatillo: volver a todo" : "Gatillo: modo abeja";
