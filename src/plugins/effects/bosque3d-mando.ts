import * as THREE from "three";
import { deRotulo, rotulo } from "./bosque3d-rotulo";
/**
 * TOCAR LA OBRA DESDE EL CASCO (FCA 30-dic-2026, #276: «¿cómo hago para interactuar con el moldeo JS ahí? … clickear y meterme en el editor acá mismo»).
 * Con la ficha de una pieza abierta y su obra corriendo: el gatillo sostenido SOBRE LA PANTALLA es el dedo o el mouse de la obra (en Partículas Fractales la gira), y la palanca señalándola acerca o aleja.
 * Al costado, un panel con los controles que su autor dejó publicados en el .cfg: se señala la barra y se mantiene el gatillo para moverla. Todo pasa en la obra que ya está corriendo: no se reinicia.
 * Mover un control es PROBAR: «Como estaba» devuelve lo que traía. Quien puede editar la pieza (`guarda` en su ficha, lo decide el servidor) ve además «Guardar en la pieza», que pide confirmar: va por el mismo camino que el editor (/e/<slug>/mol-save),
 * deja una versión nueva y se puede volver atrás desde el Studio. Se reescribe sólo el número que se movió, sobre el archivo como está ahora en el servidor; si alguien lo cambió mientras tanto, no se pisa.
 */
const fuera = /^(inlet|outlet|script|alpha|color|syncro|phase|width|height|pos_x|pos_y|organo|elemento|lamina|momento|orbita|mezcla|gira|inclina)$/, W = 640, POR = 6, CAB = 96, FILA = 92, PIE = 108, PIE2 = 82, METROS = .62;
/** cómo se llama y entre qué valores va cada control conocido: [nombre, desde, hasta, paso, qué dice en 0] */
const CONOCE: any = { corte: ["Abierto", 0, 1, .01], rompe: ["Herida cada (segundos)", 0, 30, 1, "nunca"], aviso: ["Aviso cada (segundos)", 0, 20, 1, "nunca"], latido: ["Latidos por minuto", 0, 60, 1, "ninguno"], explica: ["Explicación", 0, 1, 1, "no"], semilla: ["Semilla", 1, 60, 1], escala: ["Tamaño", .3, 3, .05] };
/** cambiarlos hace nacer la obra de nuevo: recién al soltar */ const RENACE = /^(semilla|rompe)$/;
const F = "px system-ui, 'DejaVu Sans', sans-serif", redondo = (v: number, p: number) => Number((Math.round(v / p) * p).toFixed(4));
/** el .cfg con ese único número cambiado; si ya no dice lo que decía al abrir, no se toca */
export function cambiar(x: string, n: string, i: number, de: number, a: number): string {
  const p = new RegExp("<PARAM\\b[^>]*\\bname=[\"']" + n + "[\"'][^>]*>").exec(x), fin = p ? x.indexOf("</PARAM>", p.index) : -1; if (fin < 0) throw new Error("«" + n + "» no está en el archivo"); let k = p.index; for (let j = 0; j <= i; j++) { k = x.indexOf("<VAL", k + 1); if (k < 0 || k > fin) throw new Error("«" + n + "» no está en el archivo"); }
  const d = /<D\b[^>]*>([^<]*)<\/D>/.exec(x.slice(k, fin)); if (!d || Number(d[1]) !== de) throw new Error("La pieza cambió en otro lado: abrila de nuevo"); const v = k + d.index + d[0].indexOf(">") + 1; return x.slice(0, v) + a + x.slice(v + d[1].length);
}
export class Mando {
  /** los controles de la obra que corre: { e, p, n, t, a, b, paso, cero, v, v0 } */ L: any[] = []; malla: any; private de: any = null; private pag = 0; private cv = document.createElement("canvas"); private tex: any; private clave = ""; private lee = 0;
  /** lo que un gatillo tiene agarrado: { i, k: "pantalla" | número de control } */ toma: any = null; private ult = [0, 0]; private antes = [true, true];
  private aviso = ""; private seguro = 0; private guardando = false; private get puede(): boolean { const f = this.B.ficha3d; return !!(f && f.a.ficha && f.a.ficha.guarda && f.a.ficha.slug); }
  private cambios(): any[] { return this.L.filter((q) => q.v != q.v0 && !q.debe); }
  private async guardar() {
    const C = this.cambios(), w = this.marco(), v = this.B.viva, slug = this.B.ficha3d.a.ficha.slug; if (!C.length || this.guardando) return; if (performance.now() > this.seguro) { this.seguro = performance.now() + 6000; return; }
    this.seguro = 0; this.guardando = true; this.aviso = "Guardando…"; try {
      const mol = "" + new URLSearchParams(w.location.search).get("mol"), base = new URL((/^(\/|https?:)/.test(mol) ? "" : "assets/") + mol, w.location.href), files: any = {};
      for (const q of C) {
        const n = q.e.GetMobDefinition().GetConfigName() + ".cfg", i = Math.max(0, q.p.GetIndexValue()); if (q.e.m_Config.ValueShared && q.e.m_Config.ValueShared(q.p, i)) throw new Error("«" + q.t + "» se guarda desde el editor");
        if (files[n] === undefined) { const u = new URL(n, base.href); u.searchParams.set("t", "" + Date.now()); const r = await fetch(u.href, { credentials: "same-origin", cache: "no-store" }); if (!r.ok) throw new Error("No se pudo leer la pieza"); const b = await r.arrayBuffer(), l = new TextDecoder("latin1").decode(b); files[n] = /^[^>]*encoding=["']utf-?8/i.test(l) ? new TextDecoder("utf-8").decode(b) : l; }
        files[n] = cambiar(files[n], q.n, i, q.v0, q.v);
      }
      const r = await fetch("/e/" + encodeURIComponent(slug) + "/mol-save", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { files, note: ("desde el casco: " + C.map((q) => q.t + " " + q.v).join(", ")).slice(0, 120) } }) }), j = await r.json(), R = j && j.result;
      if (!R || !R.ok) throw new Error(R && R.error ? "No se guardó: " + R.error : "No se guardó: volvé a entrar a tu cuenta"); for (const q of C) q.v0 = q.v; if (this.B.viva == v) this.aviso = "Guardado" + (R.version !== undefined ? " · versión " + R.version : "");
    } catch (e) { this.aviso = e && e.message && !/fetch|JSON/i.test(e.message) ? e.message : "No se guardó: falló la conexión"; } this.guardando = false;
  }
  constructor(private B: any) {
    this.cv.width = W; this.cv.height = 8; this.tex = rotulo(this.cv); this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); this.malla.renderOrder = 21; this.malla.frustumCulled = false; this.malla.visible = false; this.malla.name = "mando";
  }
  /** la pantalla donde corre la obra de la ficha abierta, si ya corre */
  private pantalla(): any { const f = this.B.ficha3d, v = this.B.viva; return f && f.obra && f.p && v && v.a == f.a ? f.p : null; }
  private marco(): any { try { return this.B.viva.f.contentWindow; } catch (e) { return null; } }
  private leer() {
    this.L = []; this.pag = 0; try {
      const m = this.marco().MoldeoJSView.MoldeoCS.m_Console.m_EffectManager; for (const e of [].concat(m.m_PreEffects, m.m_Effects, m.m_PostEffects)) {
        const P = e && e.m_Config && e.m_Config.m_ParamsByName; if (!P || e.Activated && !e.Activated()) continue; for (const n of Object.keys(P)) {
          const p = P[n], x = p.m_XmlAttributes || {}; if (fuera.test(n) || ("" + (x.property || p.m_Property || "")).toLowerCase() != "published" || "" + x.oculto == "1") continue; const u = this.sub(p); if (!u || p.m_Values[0].m_List.length != 1) continue;
          const s = ("" + (u.m_Text === undefined ? "" : u.m_Text)).trim(), v = Number(s); if (s === "" || !isFinite(v)) continue;   // una expresión se mueve sola: no se le pone un número encima
          const c = CONOCE[n], r = !c && e.rangoParam && e.rangoParam(n), mn = Number(x.min), mx = Number(x.max), a = c ? Math.min(c[1], v) : r ? r.min : isFinite(mn) && x.min !== undefined ? mn : Math.min(0, v * 2), b = c ? Math.max(c[2], v) : r ? r.max : isFinite(mx) && x.max !== undefined ? mx : Math.max(1, v * 2);
          this.L.push({ e, p, n, t: c ? c[0] : (n.charAt(0).toUpperCase() + n.slice(1)).replace(/_/g, " "), a, b, paso: c ? c[3] : r && r.entero ? 1 : Math.pow(10, Math.floor(Math.log(b - a) / Math.LN10) - 2), cero: c && c[4], v, v0: v });
        }
      }
    } catch (e) {}
  }
  private sub(p: any): any { const v = p.m_Values[Math.max(0, p.GetIndexValue())]; return v && v.m_List[0]; }
  /** el mismo camino que el panel de parámetros del Studio */
  private poner(q: any, v: number, ya = true) { v = Math.max(q.a, Math.min(q.b, redondo(v, q.paso))); if (!ya && RENACE.test(q.n)) { q.v = v; q.debe = true; return; } if (v == q.v && !q.debe) return; q.debe = false; try { this.sub(q.p).SetVal("" + v); q.e.ResolveValue(q.p, Math.max(0, q.p.GetIndexValue())); q.v = v; } catch (e) {} }
  /** lo que la obra recibiría de un dedo o un mouse, en sus pixels */
  private manda(tipo: string, uv: any, mas: any = {}) {
    const w = this.marco(), v = this.B.viva; try { const c = w.moSalidaBosque.lienzo, o = Object.assign({ bubbles: true, cancelable: true, clientX: uv.x * v.w, clientY: (1 - uv.y) * v.h, button: 0, buttons: tipo == "pointerup" ? 0 : 1 }, mas); c.dispatchEvent(tipo == "wheel" ? new w.WheelEvent(tipo, o) : new w.PointerEvent(tipo, Object.assign({ pointerId: 9, pointerType: "mouse", isPrimary: true }, o))); } catch (e) {}
  }
  /** ¿qué toca este rayo? { mando, k, uv, l } */
  rayo(r: any): any {
    const p = this.pantalla(); if (!p) return null; const m = this.malla.visible && r.intersectObject(this.malla)[0]; if (m) return { mando: true, k: this.en(m.uv), uv: m.uv, l: m.distance };
    const h = r.intersectObject(p)[0]; return h ? { mando: true, k: "pantalla", uv: h.uv, l: h.distance } : null;
  }
  private filas(): any[] { return this.L.slice(this.pag * POR, this.pag * POR + POR); }
  private en(uv: any): any { const y = (1 - uv.y) * this.cv.height, x = uv.x * W, n = this.filas().length, i = Math.floor((y - CAB) / FILA); if (i >= 0 && i < n) return this.pag * POR + i; if (this.puede && y > CAB + n * FILA + PIE - 12) return "guarda"; if (y > CAB + n * FILA) return x < W / 2 || this.L.length <= POR ? "vuelve" : "mas"; return ""; }
  private barra(q: any, x: number) { this.poner(q, q.a + (q.b - q.a) * Math.max(0, Math.min(1, (x * W - 36) / (W - 72))), false); }
  tocar(i: number, s: any) {
    if (s.k == "guarda") { this.guardar(); return; } if (this.guardando) return; if (s.k == "vuelve") { for (const q of this.L) this.poner(q, q.v0); return; } if (s.k == "mas") { this.pag = (this.pag + 1) % Math.ceil(this.L.length / POR); }
  }
  private agarrar(i: number, s: any) {   // al APRETAR: el gatillo del casco avisa recién al soltarlo, y así no se podía arrastrar
    if (s.k != "pantalla" && typeof s.k != "number" || this.guardando) return; if (s.k != "pantalla") { this.aviso = ""; this.seguro = 0; } this.toma = { i, k: s.k }; this.ult = [s.uv.x, s.uv.y]; if (s.k == "pantalla") this.manda("pointerdown", s.uv); else this.barra(this.L[s.k], s.uv.x);
  }
  acercar(v: number, s: any): boolean { if (!s || s.k != "pantalla") return false; if (v) this.manda("wheel", s.uv, { deltaY: -v * 600, buttons: 0 }); return true; }
  soltar() { if (this.toma && this.toma.k == "pantalla") this.manda("pointerup", { x: this.ult[0], y: this.ult[1] }); else if (this.toma) { const q = this.L[this.toma.k]; if (q && q.debe) this.poner(q, q.v); } this.toma = null; }
  /** cada cuadro. `G` = donde cuelga la interfaz del casco · `sobre` = lo que señala cada mano */
  cuadro(vr: any, G: any, sobre: any[], now: number) {
    const p = this.pantalla(); if (!p) { if (this.de) { this.toma = null; this.de = null; this.L = []; this.aviso = ""; this.seguro = 0; this.malla.visible = false; this.clave = ""; this.antes = [true, true]; } return; }
    if (this.de != this.B.viva) { this.de = this.B.viva; this.leer(); this.lee = now; } else if (!this.L.length && now - this.lee > 1500) { this.leer(); this.lee = now; }   // la obra puede tardar en tener sus efectos
    for (const i of [0, 1]) { const a = !!vr.apretado[i], s = sobre[i]; if (a && !this.antes[i] && !this.toma && s && s.mando) this.agarrar(i, s); this.antes[i] = a; }
    const t = this.toma; if (t) { const s = sobre[t.i]; if (!vr.apretado[t.i]) this.soltar(); else if (s && s.mando) { if (t.k == "pantalla") { if (s.k == "pantalla") { this.ult = [s.uv.x, s.uv.y]; this.manda("pointermove", s.uv); } } else if (s.k != "pantalla") this.barra(this.L[t.k], s.uv.x); } }
    const m = this.malla; if (m.parent != G) G.add(m); m.visible = this.L.length > 0; if (!m.visible) return; this.pintar(sobre.map((s) => s && s.mando ? s.k : null)); const h = METROS * this.cv.height / W; m.scale.set(METROS, h, 1);
    m.quaternion.copy(p.quaternion); m.rotateY(-.42); m.position.set(.65 + .05 + METROS / 2 * Math.cos(.42), .325 - h / 2, METROS / 2 * Math.sin(.42)).applyQuaternion(p.quaternion).add(p.position);
  }
  private pintar(sobre: any[]) {
    const Q = this.filas(), si = performance.now() < this.seguro, hay = this.cambios().length, di = this.aviso || (!this.puede ? "Es una prueba: no se guarda" : ""), k = JSON.stringify([di, si, hay, this.puede, this.pag, Q.map((q) => [q.n, q.v]), sobre, this.toma && this.toma.k]); if (k == this.clave) return; this.clave = k; const c = this.cv.getContext("2d"), H = CAB + Q.length * FILA + PIE + (this.puede ? PIE2 : 0); if (this.cv.height != H) this.cv.height = H;
    c.fillStyle = "#0b151b"; c.fillRect(0, 0, W, H); c.strokeStyle = "#2f5a58"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.textBaseline = "top"; c.textAlign = "left"; c.fillStyle = "#f1fbf8"; c.font = "650 34" + F; c.fillText("Controles", 36, 24); c.font = "400 24" + F; c.fillStyle = "#a9c6c2"; c.textAlign = "right"; c.fillText(di, W - 36, 31, 370);
    Q.forEach((q, i) => {
      const y = CAB + i * FILA, id = this.pag * POR + i, ap = sobre.indexOf(id) >= 0 || this.toma && this.toma.k === id, u = (q.v - q.a) / (q.b - q.a || 1), x = 36 + u * (W - 72); c.textAlign = "left"; c.font = "500 30" + F; c.fillStyle = ap ? "#e8f7c8" : "#d6efe9"; c.fillText(q.t, 36, y + 6); c.textAlign = "right"; c.fillText(!q.v && q.cero ? q.cero : q.n == "explica" ? "sí" : ("" + Number(q.v.toFixed(3))).replace(".", ","), W - 36, y + 6);
      c.fillStyle = "#21383c"; c.fillRect(36, y + 54, W - 72, 12); c.fillStyle = ap ? "#e8f7c8" : "#8ff0d8"; c.fillRect(36, y + 54, x - 36, 12); c.beginPath(); c.arc(x, y + 60, ap ? 19 : 15, 0, 7); c.fill();
    });
    const y = CAB + Q.length * FILA + 18, bot = (t: string, x: number, w: number, on: boolean, y0 = y) => { c.fillStyle = on ? "#1f4a47" : "#10222a"; c.fillRect(x, y0, w, 68); c.strokeStyle = on ? "#8ff0d8" : "#2f5a58"; c.strokeRect(x, y0, w, 68); c.fillStyle = "#eef9f6"; c.textAlign = "center"; c.font = "600 28" + F; c.fillText(t, x + w / 2, y0 + 20); };
    const mas = this.L.length > POR; bot("Como estaba", 36, mas ? 274 : W - 72, sobre.indexOf("vuelve") >= 0); if (mas) bot("Más controles", 330, 274, sobre.indexOf("mas") >= 0);
    if (this.puede) { const g = y + PIE2 + 4; if (hay && si) { c.fillStyle = "#e8f7c8"; c.fillRect(36, g, W - 72, 68); c.fillStyle = "#10200a"; c.textAlign = "center"; c.font = "650 28" + F; c.fillText("¿Guardar? Apretá otra vez", W / 2, g + 20); } else { c.globalAlpha = hay ? 1 : .45; bot("Guardar en la pieza", 36, W - 72, !!hay && sobre.indexOf("guarda") >= 0, g); c.globalAlpha = 1; } }
    this.tex.needsUpdate = true;
  }
}
