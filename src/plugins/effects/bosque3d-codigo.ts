import * as THREE from "three";
import { HECHO, NOMBRE, PARTES } from "./bosque3d-animales";
import { funcion, funciones, Renglon, renglones, shader, traer } from "./bosque3d-fuente";

/**
 * MODO CÓDIGO dentro del casco (FCA 26-dic-2026: «poder saber, entender cómo estás codificando cada cosa»).
 * Se apunta a algo y un panel dice qué es, qué plugin y qué .cfg lo hacen, qué función lo dibuja y qué parámetros lo mueven, con su valor de AHORA.
 * Los parámetros se leen del motor (m_Config); si una pieza tiene su obra corriendo, también los plugins y .cfg de esa obra. A mano sólo está `QUE`: qué función dibuja cada cosa.
 */
const MONO = "px ui-monospace, 'DejaVu Sans Mono', monospace";
const F = "px system-ui, 'DejaVu Sans', sans-serif", M = "px ui-monospace, 'DejaVu Sans Mono', monospace";
const QUE: any = {
  arbol: { t: "Árbol", hace: [["arbol()", "bosque3d-arbol.ts"], ["malla()", "bosque3d.ts"]], p: ["tronco", "apertura", "torsion", "hilos", "savia", "viento", "relieve", "bruma"] },
  pieza: { t: "Pieza en su rama", hace: [["dibujar()", "bosque3d.ts"], ["injertar()", "bosque3d.ts"], ["pfGenealogia()", "particlesfractalgpu.ts"]], p: ["dibujos", "obras_vivas", "ciclo_obra", "recuerdo_grueso", "recuerdo_fino", "viento"] },
  raiz: { t: "Raíz (tarea)", hace: [["arbol()", "bosque3d-arbol.ts"], ["levantar()", "bosque3d.ts"]], p: ["hilos", "relieve", "etiquetas"] },
  flor: { t: "Flor (comentario o tarea)", hace: [["florecer()", "bosque3d.ts"], ["flor()", "bosque3d-senderos.ts"]], p: ["mirada", "viento"] },
  sendero: { t: "Sendero", hace: [["rizoma()", "bosque3d-senderos.ts"], ["andar()", "bosque3d.ts"]], p: ["senderos", "relieve", "savia"] },
  suelo: { t: "Suelo y curvas de nivel", hace: [["alto()", "bosque3d.ts"], ["levantar()", "bosque3d.ts"], ["dirigir()", "bosque3d.ts"], ["generar()", "bosque3d-relieve.ts"], ["armarSuelo()", "particlesfractalgpu.ts"]], p: ["relieve", "relieve_luz", "piso_fractal", "bruma"] },
  abeja: { t: "Abeja", hace: [["animal()", "bosque3d-animales.ts"], ["volar()", "bosque3d-vr.ts"]], p: ["abejas", "abeja_forma", "abeja_apertura", "abeja_generaciones", "abeja_aleteo", "abeja_tamano"] },
};
const PF = "particlesfractalgpu.ts", VI = "bosque3d-vivero.ts";
/** lo que está hecho con Partículas Fractales: sus .cfg, las funciones y los shaders que lo hacen */
function conFractales(B: any, q: any): any {
  const H = B.escena.hijos, f = q.de && q.de.d.pf, c = (L: string[]) => L.filter((n) => H[n]).map((n) => leerEfecto(H[n]));
  if (q.k == "arbol" && f && B.fractal()) return { t: "Árbol", cfg: c([f.n, "raices"]), hace: [["ARBOL_VS", PF], ["MOTION_FS", PF], ["criar()", PF], ["hilosDe()", PF], ["colgar()", VI], ["sembrar()", VI], ["BRISA", PF]], p: ["angulo", "angulo_z", "largo", "vida", "vida_color", "aereas", "contrafuertes", "laterales", "acorta", "tiende", "tiende_a", "ondea", "haz", "corteza", "costillas", "viento", "bruma"] };
  if (q.k == "raiz" && f && B.fractal()) return { t: "Raíz (tarea)", cfg: c(["raices"]), hace: [["ARBOL_VS", PF], ["MOTION_FS", PF], ["colgar()", VI], ["plantar()", VI]], p: ["angulo", "largo", "acorta", "tiende", "tiende_a", "ondea", "lugar_y", "relieve"] };
  if (q.k == "suelo" && B.piso3 > .01) return { t: "Terreno y curvas de nivel", cfg: c(["piso"]), hace: [B.num("realista", 0) > .5 ? ["TIERRA_FS", PF] : ["PIEL_FS", PF], B.num("realista", 0) > .5 ? ["PASTO_VS", PF] : ["PIEL_VS", PF], ["generar()", "bosque3d-relieve.ts"], ["armarSuelo()", PF], ["alto()", "bosque3d.ts"], ["dirigir()", "bosque3d.ts"]], p: ["curvas", "curvas_cada", "organico", "lineas", "ancho", "relieve", "relieve_luz", "realista", "roca_desde"] };
  return null;
}
const v2 = (n: number) => "" + Math.round(n * 100) / 100, archivo = (u: string) => decodeURIComponent(("" + u).split("?")[0].split("/").pop());
const fuera = /^(inlet|outlet|script)$/;

/** un efecto del motor, en datos: { plugin, cfg, P: [[nombre, valor, expresión]] } */
export function leerEfecto(e: any): any {
  const c = e.m_Config, P: any[] = []; for (const n of Object.keys((c && c.m_ParamsByName) || {})) {
    if (fuera.test(n)) continue; const p = c.m_ParamsByName[n]; let ex = "", v = "";
    try { const L = p.m_Values[Math.max(0, p.GetIndexValue())].m_List; ex = L.map((d: any) => ("" + (d.m_Text === undefined ? "" : d.m_Text)).trim()).join(" "); } catch (x) {}
    const ty = p.GetParamDefinition().m_Type; if (ty >= 6 && ty <= 15) v = ex; else if (p.m_Values[0] && p.m_Values[0].m_List.length == 1) try { const z = Number(c.Eval(n)); v = isNaN(z) ? ex : v2(z); } catch (x) { v = ex; } else v = ex;
    P.push([n, v, ex != "" && isNaN(Number(ex)) && ex != v ? ex : ""]);
  }
  let cfg = ""; try { cfg = "" + e.GetMobDefinition().GetConfigName(); } catch (x) {} if (!cfg) try { cfg = "" + e.GetConfigName(); } catch (x) {} return { plugin: "" + e.GetName(), cfg: cfg && archivo(cfg).replace(/\.cfg$/, "") + ".cfg", P };
}

/** los parámetros del bosque como se ven ahora: lo ajustado desde la muñeca gana, y se dice */
function delBosque(B: any): any { const e = leerEfecto(B); for (const x of e.P) if (B.ajuste[x[0]] !== undefined) { x[1] = v2(B.ajuste[x[0]]) + " (tuyo)"; x[2] = ""; } return e; }

export class Codigo {
  fu: any = null; private hace: string[][] = [];
  prendido = false; completo = false; cajas: any[] = []; parte = ""; private fijo = false; private cand = ""; private desde = 0; private sobre = ""; fondo = .55; malla: any; que: any = null; texto: string[] = []; private cv = document.createElement("canvas"); private tex: any; private clave = ""; private t = 0;
  /** qué tan opaco es el fondo del panel: lo elige la persona y queda en su casco */
  cambiarFondo() { const N = [.15, .35, .55, .75, 1], i = N.findIndex((n) => n > this.fondo + .01); this.fondo = N[i < 0 ? 0 : i]; this.clave = ""; try { localStorage.setItem("mo_codigo_fondo", "" + this.fondo); } catch (e) { /* sin guardar */ } }
  constructor(private B: any) {
    try { const f = parseFloat(localStorage.getItem("mo_codigo_fondo")); if (f >= .1 && f <= 1) this.fondo = f; } catch (e) { /* el de siempre */ }
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.malla.renderOrder = 23; this.malla.frustumCulled = false; this.malla.visible = false;
  }
  /** qué señala el rayo `q`; las piezas y los árboles ya los buscó bosque3d */
  private senala(i: number, q: any, abeja: any): any {
    const B = this.B, a = B.piezaAp[i]; if (abeja) return { k: "abeja", de: abeja.de, id: "", b: abeja, e: abeja.e }; if (a) return a.flor ? { k: "flor", de: a.flor.o, n: a.flor.L[0].n, a } : { k: a.raiz ? "raiz" : "pieza", de: B.T.find((o: any) => o.d == a.de), n: a.ficha.n, a };
    if (B.apuntado[i]) return { k: "arbol", de: B.apuntado[i], n: B.apuntado[i].d.nombre }; if (!q) return null;
    const p = q.de.clone(); for (let s = 0; s < 90; s++) { p.addScaledVector(q.hacia, .3); if (p.y > B.alto(p.x, p.z)) continue; for (const e of B.sen) for (const c of e.eje) if (Math.hypot(c[0] - p.x, c[1] - p.z) < .6) return { k: "sendero", e, n: B.T[e.a].d.nombre + " – " + B.T[e.b].d.nombre }; return { k: "suelo", x: p.x, z: p.z }; }
    return null;
  }
  /** lo propio de ESTE objeto: de dónde sale su forma */
  private suyo(q: any): string[][] {
    const B = this.B, o = q.de, A = o && o.A, L: string[][] = [];
    if (q.k == "arbol") L.push(["semilla", "" + o.d.semilla], ["alto", v2(A.alto) + " m"], ["radio", v2(A.radio) + " m"], ["piezas", "" + o.d.piezas.length], o.d.pf && B.fractal() ? ["especie", o.d.pf.n + (o.d.pf.mayor ? " (el de más actividad)" : "")] : ["hilos dibujados", "" + A.hilos.length], ["suelo", v2(o.y) + " m"]);
    else if (q.k == "pieza") L.push(["id", "" + q.a.ficha.id], ["árbol", o ? o.d.nombre : ""], ["dibujo", q.a.ficha.vineta ? archivo(q.a.ficha.vineta) : "espiral (sin imagen)"], ["obra", q.a.ficha.mol ? q.a.ficha.mol + ".mol" : "no tiene"]);
    else if (q.k == "raiz") L.push(["árbol", o ? o.d.nombre : ""]); else if (q.k == "flor") L.push(["árbol", o ? o.d.nombre : ""], ["conversaciones", "" + q.a.flor.L.length], ["sin responder", "" + q.a.flor.sin], ["perfume", v2(q.a.flor.hu)]);
    else if (q.k == "sendero") L.push(["tipo", q.e.principal ? "principal" : "secundario"], ["largo", v2(q.e.largo) + " m"], ["marca", v2(B.marca(q.e))]); else if (q.k == "suelo") L.push(["altura acá", v2(B.alto(q.x, q.z)) + " m"]);
    else if (q.k == "abeja") L.push(["ronda", o ? o.d.nombre : "a quien camina"], ["células", "" + q.b.M.celulas]);
    return L;
  }
  /** los efectos de la obra que está corriendo en esa pieza */
  private obra(q: any): any[] {
    const v = this.B.viva; if (q.k != "pieza" || !v || v.a != q.a) return []; try { const W: any = v.f.contentWindow, m = W.MoldeoJSView.MoldeoCS.m_Console.m_EffectManager; return [].concat(m.m_PreEffects, m.m_Effects, m.m_PostEffects).filter((e: any) => e && e.m_Config).map(leerEfecto); } catch (e) { return []; }
  }
  /** cada cuadro. `sobre` = abeja apuntada por cada mano */
  cuadro(vr: any, abejas: any[], rumbo: number, p: any, now: number, panel: string[]) {
    this.malla.visible = this.prendido; if (!this.prendido) { this.fu = null; this.que = null; this.fijo = false; this.parte = ""; this.cajas = []; return; } const enc = panel.filter((x) => x)[0] || ""; this.sobre = enc == "-" ? "" : enc;
    const R = vr.rayos(); let q: any = null; this.ahora = null; for (let i = 0; i < 2 && !q; i++) if (R[i] && !(this.B.adentro.sobre[i] && this.B.adentro.sobre[i].id !== undefined)) q = this.senala(i, R[i], abejas[i]); // llevar la mano del animal a la ventana cruza el suelo y los árboles: cambia lo que se explica sólo si se lo señala un momento
    if (!enc) this.ahora = q; if (q && !this.fijo && !enc) { const k = q.k + (q.n || "") + (q.b ? q.b.f : ""); if (k != this.cand) { this.cand = k; this.desde = now; } if (!this.que || now - this.desde > 350) { if (!this.que || !this.que.b || this.que.b != q.b) this.parte = ""; this.que = q; } }
    const a = rumbo, m = this.malla; m.position.set(p.x - Math.sin(a) * 1.15, p.y - .06, p.z - Math.cos(a) * 1.15); m.rotation.set(0, a, 0, "YXZ"); if (now - this.t > 150) { this.t = now; try { this.pintar(); } catch (e) { this.prendido = false; console.error("bosque3d código:", e); } }
  }
  /** gatillo sobre un árbol, una raíz o el terreno: queda fijo en la ventana, para ir abriendo su código con calma (FCA #181) */
  private ahora: any = null; private verCfg = -1;
  fijarLoSenalado(): boolean { const q = this.ahora; if (!q || q.b) return false; this.que = q; this.fijo = true; this.fu = null; this.completo = false; this.verCfg = -1; this.clave = ""; return true; }
  /** gatillo sobre un animal: queda fijo en la ventana, aunque se vaya volando */
  fijar(b: any) { this.que = { k: "abeja", de: b.de, id: "", b, e: b.e }; this.fijo = true; this.parte = ""; this.completo = false; this.clave = ""; }
  en(uv: any): string { const y = (1 - uv.y) * this.cv.height, x = uv.x * this.cv.width, c = this.cajas.filter((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h)[0]; return c ? c.id : ""; }
  /** abre un .ts: en una función, o en la lista de las que tiene */
  private abrir(f: string, n: string) {
    const u: any = this.fu = { f, n, p: 0, L: null, N: null, e: "", de: this.fu }; this.clave = "";
    traer(f).then((t) => { if (n) { const s = /^[A-Z][A-Z0-9_]+$/.test(n) ? shader(t, n) : funcion(t, n); if (s) u.L = renglones(s, 88); else u.e = "No encontré " + n + " en " + f; } else u.N = funciones(t).map((x) => x.n).filter((x, i, a) => a.indexOf(x) == i); this.clave = ""; }, (e) => { console.error("bosque3d código:", e); u.e = "No se pudo traer " + f; this.clave = ""; });
  }
  private hojas(): number { const u = this.fu; return Math.max(1, Math.ceil(u.L ? u.L.length / 34 : u.N ? u.N.length / 30 : 1)); }
  /** el código, con el color de cada cosa: comentario, texto, palabra del lenguaje, número y función */
  private verFuente() {
    const u = this.fu, W = 1240, H = 1180, c = this.cv.getContext("2d"), n = this.hojas(), k = ["ts", u.f, u.n, u.p, !!u.L, !!u.N, u.e, this.sobre, this.fondo].join("|"); if (k == this.clave) return; this.clave = k; this.cv.width = W; this.cv.height = H; this.cajas = []; const T: string[] = [];
    c.fillStyle = "rgba(8,16,21," + Math.max(.82, this.fondo) + ")"; c.fillRect(0, 0, W, H); c.strokeStyle = "#2f5a58"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.textBaseline = "top";
    const di = (t: string, x: number, y: number, f: string, col: string) => { c.font = f; c.fillStyle = col; c.fillText(t, x, y); T.push(t); }, boton = (id: string, t: string, x: number, y: number, w: number, h = 58, f = "600 27" + F) => { const s = this.sobre == id; this.cajas.push({ id, x, y, w, h }); c.fillStyle = s ? "#1f4a47" : "rgba(20,40,44,.75)"; c.fillRect(x, y, w, h); c.strokeStyle = s ? "#8ff0d8" : "#2f5a58"; c.lineWidth = s ? 4 : 2; c.strokeRect(x, y, w, h); di(t, x + 14, y + h / 2 - 15, f, "#f1fbf8"); };
    di(u.n ? /^[A-Z][A-Z0-9_]+$/.test(u.n) ? u.n + " · shader" : u.n + "()" : "Funciones de " + u.f, 32, 26, "650 38" + F, "#f1fbf8"); di(u.n ? u.f + (n > 1 ? " · hoja " + (u.p + 1) + " de " + n : "") : u.N ? u.N.length + " funciones" + (n > 1 ? " · hoja " + (u.p + 1) + " de " + n : "") : "", 32, 74, "400 23" + MONO, "#a9c6c2");
    if (u.e || (!u.L && !u.N)) di(u.e || "Trayendo el código…", 32, 140, "400 28" + F, u.e ? "#ffb3a4" : "#a9c6c2");
    if (u.L) { const C: any = { c: "#7fae93", t: "#ffc39a", p: "#8fd3ff", n: "#ffe59a", f: "#f6f1a8", " ": "#e6f3ef" }; c.font = "400 22" + MONO; const an = c.measureText("M").width; u.L.slice(u.p * 34, u.p * 34 + 34).forEach((l: Renglon, i: number) => { const y = 116 + i * 28.6; for (let a = 0; a < l.s.length;) { let b = a + 1; while (b < l.s.length && l.k[b] == l.k[a]) b++; c.fillStyle = C[l.k[a]]; c.fillText(l.s.slice(a, b), 32 + a * an, y); a = b; } T.push(l.s); }); }
    if (u.N) u.N.slice(u.p * 30, u.p * 30 + 30).forEach((x: string, i: number) => boton("fn:" + x, x + "()", 32 + (i % 3) * 396, 130 + Math.floor(i / 3) * 90, 380, 70, "400 25" + MONO));
    if (u.p > 0) boton("hoja-", "Anterior", 32, H - 82, 180); if (u.p < n - 1) boton("hoja+", "Siguiente", 228, H - 82, 190); if (u.n) boton("lista", "Funciones del archivo", 560, H - 82, 340); boton("ts-volver", "Volver", W - 212, H - 82, 180); this.texto = T; const g = 1.12 / W; this.malla.scale.set(W * g, H * g, 1); this.tex.needsUpdate = true;
  }
  elegir(id: string) {
    if (!id) return; const u = this.fu; if (u) { if (id == "ts-volver") this.fu = u.de; else if (id == "lista") this.abrir(u.f, ""); else if (id.slice(0, 3) == "fn:") this.abrir(u.f, id.slice(3)); else if (id == "hoja+") u.p = Math.min(this.hojas() - 1, u.p + 1); else if (id == "hoja-") u.p = Math.max(0, u.p - 1); this.clave = ""; return; }
    if (id.slice(0, 3) == "ts:") { const h = this.hace[+id.slice(3)]; if (h) this.abrir(h[1], h[0].replace("()", "")); return; } if (id.slice(0, 4) == "cfg:") { this.verCfg = +id.slice(4); this.clave = ""; return; } if (id == "todos" && this.verCfg >= 0) { this.verCfg = -1; this.clave = ""; return; } if (id == "todos") { this.completo = !this.completo; this.clave = ""; return; } if (id == "soltar") { this.fijo = false; this.parte = ""; this.que = null; this.verCfg = -1; } else if (id == "volver") this.parte = ""; else this.parte = id; this.clave = ""; }
  /** el esquema: el animal visto de arriba, con cada parte y su nombre. Se dibuja con la misma geometría que vuela, no es una lámina aparte */
  private esquema() {
    const q = this.que, M = q.b.M, W = 1100, H = 860, c = this.cv.getContext("2d"), yo = delBosque(this.B), k = [M.tipo, this.parte, this.sobre, this.fijo, this.fondo, yo.P.map((x: any) => x[1]).join()].join("|"); if (k == this.clave) return; this.clave = k; this.cv.width = W; this.cv.height = H; this.cajas = [];
    c.fillStyle = "rgba(11,21,27," + this.fondo + ")"; c.fillRect(0, 0, W, H); c.strokeStyle = "#2f5a58"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.textBaseline = "top";
    const X: number[] = [], Z: number[] = []; for (const t of M.trazos) { X.push(t.q[0]); Z.push(t.q[2]); } const x1 = Math.max.apply(null, X), z0 = Math.min.apply(null, Z), z1 = Math.max.apply(null, Z), e = Math.min(270 / x1, 620 / (z1 - z0)), px = (p: number[]) => [310 + p[0] * e, 130 + (z1 - p[2]) * e], vivo = this.sobre && M.partes[this.sobre] ? this.sobre : M.partes[this.parte] ? this.parte : "";
    c.globalCompositeOperation = "lighter"; c.lineWidth = 1.6; for (const t of M.trazos) { const a = px(t.p), b = px(t.q), l = vivo ? t.parte == vivo ? 1.15 : .22 : .8; c.strokeStyle = "rgb(" + t.c.map((v: number) => Math.round(Math.min(255, Math.max(0, v) * 255 * l))).join() + ")"; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } c.globalCompositeOperation = "source-over";
    const T: string[] = [], di = (t: string, x: number, y: number, f: string, col: string) => { c.font = f; c.fillStyle = col; c.fillText(t, x, y); T.push(t); }, boton = (id: string, t: string, n: string, x: number, y: number, w: number) => { const s = this.sobre == id; this.cajas.push({ id, x, y, w, h: 58 }); c.fillStyle = s ? "#1f4a47" : "rgba(20,40,44,.75)"; c.fillRect(x, y, w, 58); c.strokeStyle = s ? "#8ff0d8" : "#2f5a58"; c.lineWidth = s ? 4 : 2; c.strokeRect(x, y, w, 58); di(t, x + 18, y + 14, "600 28" + F, "#f1fbf8"); if (n) { c.textAlign = "right"; di(n, x + w - 16, y + 17, "400 23" + MONO, "#a9c6c2"); c.textAlign = "left"; } };
    const val = (n: string) => { const v = yo.P.find((z: any) => z[0] == n); return v ? v[1] : "falta en el .cfg"; }; di(NOMBRE[M.tipo] + ": cómo está " + HECHO[M.tipo], 36, 30, "650 42" + F, "#f1fbf8");
    if (!this.parte) { let y = 110; for (const n of Object.keys(PARTES)) if (M.partes[n] || n == "vuelo") { boton(n, PARTES[n].t, M.partes[n] ? M.partes[n] + " trazos" : "", 640, y, 420); y += 68; } di("Tocá una parte para ver qué hace", 640, y + 8, "400 24" + F, "#8ff0d8"); }
    else { const P = PARTES[this.parte]; let y = 110; di(P.t, 640, y, "650 36" + F, "#ffe59a"); y += 54; c.font = "400 26" + F; let g = ""; const R: string[] = []; for (const w of P.d.join(" ").split(" ")) { if (g && c.measureText(g + " " + w).width > 424) { R.push(g); g = w; } else g = g ? g + " " + w : w; } R.push(g); for (const l of R) { di(l, 640, y, "400 26" + F, "#e6f3ef"); y += 35; } y += 16; this.hace = [[P.f, this.parte == "vuelo" ? "bosque3d-vr.ts" : "bosque3d-animales.ts"]]; boton("ts:0", P.f, "ver código", 640, y, 420); y += 76; di("Parámetros y su valor de ahora", 640, y, "600 24" + F, "#8ff0d8"); y += 40; for (const n of P.p) { di(n, 640, y, "400 24" + MONO, "#a9c6c2"); di(val(n), 960, y, "400 24" + MONO, "#ffe59a"); y += 34; } boton("volver", "Ver todas las partes", "", 640, 700, 420); }
    if (this.fijo) boton("soltar", "Señalar otra cosa", "", 640, 776, 420); di(M.celulas + " trazos en total · " + yo.plugin + " › " + yo.cfg, 36, H - 46, "400 22" + MONO, "#a9c6c2"); this.texto = T; const g = 1.0 / W; this.malla.scale.set(W * g, H * g, 1); this.tex.needsUpdate = true;
  }
  private pintar() {
    if (this.fu) { this.verFuente(); return; }
    if (!this.completo && this.que && this.que.b) { this.esquema(); return; }
    const q = this.que, W = 920, m = 36, L: any[] = [], ti = (t: string) => L.push({ t, f: "650 40" + F, c: "#f1fbf8", h: 54 }), su = (t: string) => L.push({ t, f: "600 25" + F, c: "#8ff0d8", h: 44, a: 12 }), fi = (a: string, b: string, c = "#f1fbf8") => L.push({ t: a, b, f: "400 27" + M, c: "#a9c6c2", d: c, h: 36 });
    const yo = delBosque(this.B); let mol = "Bosque_Forest.mol"; try { mol = archivo(new URLSearchParams(window.location.search).get("mol") || mol); } catch (e) {}
    if (this.completo) { ti("Todos los parámetros"); fi(yo.plugin, mol + " › " + yo.cfg); su("Nombre y valor de ahora"); for (const x of yo.P) fi(x[0], x[1] + (x[2] ? "  = " + x[2] : "")); }
    else if (q && this.verCfg >= 0 && (conFractales(this.B, q) || { cfg: [] }).cfg[this.verCfg]) { const e = conFractales(this.B, q).cfg[this.verCfg]; ti(e.cfg); fi(e.plugin, mol + " › " + e.cfg); su("Nombre y valor de ahora"); for (const x of e.P.filter((z: any) => z[1] !== "" && !/^(syncro|phase|alpha|geometry_mode|forma|viscosity)$/.test(z[0]))) fi(x[0], x[1] + (x[2] ? "  = " + x[2] : "")); }
    else if (!q) { ti("Modo código"); L.push({ t: "Apuntá a algo. Con el gatillo queda fijo y podés abrir su código.", f: "400 28" + F, c: "#a9c6c2", h: 44 }); }
    else {
      const X = conFractales(this.B, q), D = X || QUE[q.k]; ti(D.t + (q.n ? ": " + q.n : "")); su("Plugin y configuración"); if (X) X.cfg.forEach((e: any, i: number) => { fi(e.plugin, e.cfg + "  ›", "#ffc39a"); L[L.length - 1].id = "cfg:" + i; L[L.length - 1].h = 46; }); else fi(yo.plugin, mol + " › " + yo.cfg); su("Lo dibuja"); this.hace = D.hace; D.hace.forEach((h: string[], i: number) => { fi(h[0], (/^[A-Z]/.test(h[0]) ? "shader · " : "") + h[1] + "  ›", "#8fd3ff"); L[L.length - 1].id = "ts:" + i; L[L.length - 1].h = 46; });
      su("Parámetros que lo mueven"); for (const n of D.p) { const en = (e: any) => e && e.P.find((k: any) => k[0] == n), x = (X && en(X.cfg[0])) || en(yo);   // lo que no está en su .cfg se lee del bosque (viento, relieve: lo que se ajusta en la muñeca)
        if (X && !x) continue; fi(n, x ? x[1] + (x[2] ? "  = " + x[2] : "") : "falta en el .cfg", x ? "#ffe59a" : "#ffb3a4"); }
      const s = this.suyo(q); if (s.length) { su("De este objeto"); for (const x of s) fi(x[0], x[1]); }
      const O = this.obra(q); if (O.length) { su("La obra que corre acá: " + q.a.ficha.mol + ".mol"); for (const e of O) fi(e.plugin, e.cfg + " · " + e.P.length + " parámetros"); }
    }
    if (this.fijo && !this.completo && this.verCfg < 0) L.push({ t: "Señalar otra cosa", id: "soltar", f: "600 25" + F, c: "#8ff0d8", h: 50, a: 16 });
    L.push({ t: this.completo || this.verCfg >= 0 ? "Volver" : "Todos los parámetros", id: "todos", f: "600 25" + F, c: "#8ff0d8", h: 50, a: 16 });
    const k = this.sobre + JSON.stringify(L); if (k == this.clave) return; this.clave = k; this.cajas = []; this.texto = L.map((l) => l.t + (l.b !== undefined ? " | " + l.b : "")); const c = this.cv.getContext("2d"), H = 2 * m + L.reduce((s, l) => s + l.h + (l.a || 0), 0); this.cv.width = W; this.cv.height = H; c.fillStyle = "rgba(11,21,27," + this.fondo + ")"; c.fillRect(0, 0, W, H); c.strokeStyle = "#2f5a58"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.textBaseline = "top";
    const corta = (t: string, w: number) => { if (c.measureText(t).width <= w) return t; while (t.length > 1 && c.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
    let y = m; for (const l of L) { y += l.a || 0; if (l.id) { const s = this.sobre == l.id; this.cajas.push({ id: l.id, x: m - 14, y: y - 8, w: W - 2 * m + 28, h: l.h - 4 }); c.fillStyle = s ? "#1f4a47" : "rgba(20,40,44,.75)"; c.fillRect(m - 14, y - 8, W - 2 * m + 28, l.h - 4); if (s) { c.strokeStyle = "#8ff0d8"; c.lineWidth = 3; c.strokeRect(m - 14, y - 8, W - 2 * m + 28, l.h - 4); } } c.font = l.f; c.fillStyle = l.c; c.fillText(corta(l.t, l.b === undefined ? W - 2 * m : 330), m, y); if (l.b !== undefined) { c.fillStyle = l.d; c.fillText(corta("" + l.b, W - 2 * m - 350), m + 350, y); } y += l.h; }
    const e = Math.min(.74 / W, 1.25 / H); this.malla.scale.set(W * e, H * e, 1); this.tex.needsUpdate = true;
  }
}
