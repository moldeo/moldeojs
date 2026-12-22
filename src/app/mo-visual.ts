/**
 * E9 — ÁRBOL DE PARÁMETROS VISUALES de una escena (FCA 9-dic-2026; forest-keeper 13-dic). Primer caso: hero de Moldeo Forest
 * (L07_Paisaje = día, L07_Noche = noche).
 *
 * Cada escena puede traer un `visual.json` al lado del .mol:
 *   { "nodos": { "visual": {…base…}, "dia": {…}, "dia/soleado": {…}, "noche": {"escena": "/e/…/L07_Noche.mol", "cuando": {…}} } }
 * - La RUTA es la clave; el padre es el prefijo ("dia/soleado" ⇒ "dia" ⇒ "visual") salvo `hereda_de` explícito.
 *   El hijo HEREDA todo y sólo pisa lo que cambia (merge profundo; listas y números se reemplazan) ⇒ un nodo nuevo = UN bloque.
 * - Un nodo que vive en OTRA escena es un stub con `escena` (el .mol servido): pedirlo (o algo debajo) recarga el player con ese .mol.
 * - Campos de un nodo (todos opcionales):
 *     capas      {"<capa>": true|false|alfa}           encender/apagar (multiplica el alfa de la capa)
 *     tintes     {"*": [r,g,b], "<capa>": [r,g,b]}      multiplicador de color ("*" = todas las capas salvo velo/sombra y las nombradas)
 *     luz        {capa, intensidad, posicion:[dx,dy], fase, hemisferio:"sur"|"norte",
 *                 sombra:{capa, radio, color:[r,g,b], como}}    astro (sol/luna): alfa, corrimiento (fracción del cuadro), fase 0 nueva · 0.5 llena
 *                                                        · 1 nueva; la fase mueve la capa `sombra` (disco del color del cielo) sobre el astro
 *     velo       {capa, color:[r,g,b], alfa}            lámina plana teñida encima del paisaje (bruma, eclipse, amanecer)
 *     particulas {capa, intensidad, color:[r,g,b]}      las luces-partícula
 *     cuando     {hora:[desde,hasta), luna:[min,max], fase:[min,max]}   condición para `auto` (no se hereda)
 *     por_defecto true                                  hijo que `auto` elige si ninguno cumple su `cuando` (no se hereda)
 * - Selección (URL del player): `?visual=<ruta>` | `auto` (hora local + luna real; puede cambiar de escena) |
 *   `auto_tema` (se queda en la escena que eligió el host —p. ej. Folio claro/oscuro— y elige la hoja) · `ahora=<ISO local>` simula
 *   la fecha/hora · `hacia=<ruta>[,<ruta>…]&dur=<s>[,<s>…]` interpola desde `visual` hasta cada una, en orden (repetir la actual = esperar) · `window.moVisual.ir(ruta, s)` desde JS.
 * - SIN `?visual=` no se pide visual.json y el player hace exactamente lo de siempre (ningún otro proyecto cambia).
 * - Las capas propias del visual (sombra, velo) vienen con alfa 0 en su .cfg: sin visual no se ven; con visual su alfa lo fija el nodo.
 * - El visual NO pisa parámetros del .cfg: es un multiplicador por capa (rgb·a + dx/dy) encima de lo que el .cfg evalúa
 *   (image.ts y particlesfractal lo leen de `fx.moVis`) ⇒ las respiraciones/parallax de cada capa siguen intactas.
 */
import { moCacheBust } from "./mo-cache-bust";

/** multiplicador por capa; `fijo` = 1 ⇒ el alfa ES `a` (capas propias del visual —sombra, velo— que en el .cfg tienen alfa 0) */
export interface moVisCapa { r: number; g: number; b: number; a: number; dx: number; dy: number; fijo: number; }
export interface moVisContexto { hora: number; luna: number; fase: number; fecha: string; }

const NO_HEREDA = ["cuando", "por_defecto", "hereda_de"];
const RAIZ = "visual";

export function moVisIdentidad(): moVisCapa { return { r: 1, g: 1, b: 1, a: 1, dx: 0, dy: 0, fijo: 0 }; }

function esObj(x: any): boolean { return !!x && typeof x == "object" && !Array.isArray(x); }

/** merge profundo: objetos se mezclan, todo lo demás (números, listas, textos) lo reemplaza `b` */
export function moVisMerge(a: any, b: any): any {
  if (!esObj(a) || !esObj(b)) return b === undefined ? a : b;
  const r: any = {};
  for (const k of Object.keys(a)) r[k] = a[k];
  for (const k of Object.keys(b)) r[k] = esObj(a[k]) && esObj(b[k]) ? moVisMerge(a[k], b[k]) : b[k];
  return r;
}

/** "visual/noche/luna_llena" | "noche/luna_llena/" ⇒ "noche/luna_llena"; "" o "visual" ⇒ "visual" */
export function moVisNorm(ruta: string): string {
  let r = ("" + (ruta || "")).trim().replace(/^\/+|\/+$/g, "");
  if (r == RAIZ || r == "") return RAIZ;
  if (r.indexOf(RAIZ + "/") == 0) r = r.substring(RAIZ.length + 1);
  return r;
}

export function moVisPadre(nodos: any, ruta: string): string {
  if (ruta == RAIZ) return null;
  const n = nodos[ruta];
  if (n && n.hereda_de) return moVisNorm(n.hereda_de);
  const i = ruta.lastIndexOf("/");
  return i < 0 ? RAIZ : ruta.substring(0, i);
}

/** la ruta pedida o, si no está en ESTE archivo, el ancestro más profundo que sí (un stub de otra escena) */
export function moVisExistente(nodos: any, ruta: string): string {
  let r = moVisNorm(ruta);
  while (r != RAIZ && !nodos[r]) { const i = r.lastIndexOf("/"); r = i < 0 ? RAIZ : r.substring(0, i); }
  return r;
}

/** nodo resuelto: la cadena de herencia (raíz → nodo) mezclada; `cuando`/`por_defecto`/`hereda_de` no se heredan */
export function moVisResolver(arbol: any, ruta: string): any {
  const nodos = (arbol && arbol.nodos) || {};
  const r = moVisExistente(nodos, ruta);
  const cadena: string[] = [];
  let p = r;
  while (p && cadena.indexOf(p) < 0 && cadena.length < 32) { cadena.unshift(p); p = moVisPadre(nodos, p); }
  let res: any = {};
  for (const k of cadena) {
    const n = Object.assign({}, nodos[k] || {});
    for (const x of NO_HEREDA) delete n[x];
    res = moVisMerge(res, n);
  }
  res._ruta = r; res._cadena = cadena;
  return res;
}

/** hijos en el ÁRBOL (por prefijo de ruta; `hereda_de` sólo cambia de dónde hereda VALORES, no dónde cuelga) */
export function moVisHijos(nodos: any, ruta: string): string[] {
  return Object.keys(nodos).filter((k) => {
    if (k == RAIZ || k == ruta) return false;
    const i = k.lastIndexOf("/");
    return (i < 0 ? RAIZ : k.substring(0, i)) == ruta;
  });
}

function enRango(v: number, r: any, ciclo: number): boolean {
  if (!Array.isArray(r) || r.length < 2) return true;
  const a = Number(r[0]), b = Number(r[1]);
  if (ciclo && a > b) return v >= a || v < b;      // hora [19.5, 7) cruza la medianoche
  return v >= a && v < b;
}

export function moVisCumple(cuando: any, ctx: moVisContexto): boolean {
  if (!esObj(cuando)) return false;
  return enRango(ctx.hora, cuando.hora, 24) && enRango(ctx.luna, cuando.luna, 0) && enRango(ctx.fase, cuando.fase, 0);
}

/**
 * `auto`: baja desde la raíz eligiendo, en cada nivel, el PRIMER hijo (orden del json) cuyo `cuando` se cumple; si ninguno, el
 * `por_defecto`; si tampoco, se queda en ese nivel. `soloLocales` (auto_tema): sólo hijos sin `escena` (no cambia de escena).
 */
export function moVisAuto(arbol: any, ctx: moVisContexto, soloLocales: boolean): string {
  const nodos = (arbol && arbol.nodos) || {};
  let r = RAIZ;
  for (let i = 0; i < 16; i++) {
    let hijos = moVisHijos(nodos, r);
    if (soloLocales) hijos = hijos.filter((h) => !(nodos[h] && nodos[h].escena));
    if (!hijos.length) break;
    let elegido = hijos.find((h) => moVisCumple(nodos[h].cuando, ctx));
    if (!elegido) elegido = hijos.find((h) => nodos[h].por_defecto);
    if (!elegido && soloLocales && hijos.length == 1) elegido = hijos[0];
    if (!elegido) break;
    r = elegido;
    if (nodos[r].escena) break;                     // stub de otra escena: sigue allá
  }
  return r;
}

/** Luna real: edad sinódica desde la luna nueva del 6-ene-2000 18:14 UTC. fase 0 nueva · 0.5 llena; luna = fracción iluminada. */
export function moVisLuna(fecha: Date): { fase: number; luna: number } {
  const SIN = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
  const dias = (fecha.getTime() - ref) / 86400000;
  const fase = (((dias / SIN) % 1) + 1) % 1;
  return { fase, luna: (1 - Math.cos(2 * Math.PI * fase)) / 2 };
}

/** contexto del visitante: hora LOCAL de su navegador + luna real; `ahora` (ISO sin zona = hora local) lo simula */
export function moVisContextoDe(ahora?: string): moVisContexto {
  let f = new Date();
  if (ahora) { const g = new Date(ahora); if (!isNaN(g.getTime())) f = g; }
  const l = moVisLuna(f);
  return { hora: f.getHours() + f.getMinutes() / 60, luna: l.luna, fase: l.fase, fecha: f.toString() };
}

function num(x: any, d: number): number { const n = Number(x); return isFinite(n) ? n : d; }
function rgb(c: any): number[] { return Array.isArray(c) && c.length >= 3 ? [num(c[0], 1), num(c[1], 1), num(c[2], 1)] : null; }

/** nodo resuelto ⇒ multiplicador por capa (sólo para `etiquetas`, las capas que tiene la escena) */
export function moVisCompilar(nodo: any, etiquetas: string[]): { [k: string]: moVisCapa } {
  const out: { [k: string]: moVisCapa } = {};
  for (const e of etiquetas) out[e] = moVisIdentidad();
  const luz = esObj(nodo.luz) ? nodo.luz : {}, velo = esObj(nodo.velo) ? nodo.velo : {}, par = esObj(nodo.particulas) ? nodo.particulas : {};
  const sombra = esObj(luz.sombra) ? luz.sombra : {};
  const especiales = [velo.capa, sombra.capa].filter((x) => !!x);
  const tintes = esObj(nodo.tintes) ? nodo.tintes : {};
  const todas = rgb(tintes["*"]);
  for (const e of etiquetas) {
    const t = rgb(tintes[e]) || (especiales.indexOf(e) < 0 ? todas : null);
    if (t) { out[e].r = t[0]; out[e].g = t[1]; out[e].b = t[2]; }
  }
  const capas = esObj(nodo.capas) ? nodo.capas : {};
  for (const e of Object.keys(capas)) if (out[e]) out[e].a *= capas[e] === true ? 1 : capas[e] === false ? 0 : num(capas[e], 1);
  if (luz.capa && out[luz.capa]) {
    const L = out[luz.capa], I = Math.max(0, num(luz.intensidad, 1));
    const pos = Array.isArray(luz.posicion) ? luz.posicion : [0, 0];
    L.a *= I; L.dx += num(pos[0], 0); L.dy += num(pos[1], 0);
    if (sombra.capa && out[sombra.capa]) {
      const S = out[sombra.capa]; S.fijo = 1;
      const f = (((num(luz.fase, 0.5)) % 1) + 1) % 1;
      const k = 1 - Math.abs(1 - 2 * f);                         // 0 nueva · 1 llena
      const crece = f < 0.5, sur = (luz.hemisferio || "sur") != "norte";
      const lado = (crece == sur) ? 1 : -1;                       // sur creciente: luz a la izquierda ⇒ la sombra se va a la derecha
      const c = rgb(sombra.color); if (c) { S.r = c[0]; S.g = c[1]; S.b = c[2]; }
      const como = sombra.como && out[sombra.como];               // la sombra se tiñe como el cielo que tapa
      if (como) { S.r *= como.r; S.g *= como.g; S.b *= como.b; }
      S.dx += num(pos[0], 0) + lado * 2.1 * num(sombra.radio, 0.012) * k; S.dy += num(pos[1], 0);
      if (k > 0.995 || I <= 0.001) S.a = 0;
    }
  } else if (sombra.capa && out[sombra.capa]) out[sombra.capa].a = 0;
  if (velo.capa && out[velo.capa]) {
    const c = rgb(velo.color) || [1, 1, 1], V = out[velo.capa]; V.fijo = 1;
    V.r = c[0]; V.g = c[1]; V.b = c[2]; V.a *= Math.max(0, Math.min(1, num(velo.alfa, 0)));
  }
  if (par.capa && out[par.capa]) {
    const P = out[par.capa], c = rgb(par.color);
    P.a *= Math.max(0, num(par.intensidad, 1));
    if (c) { P.r = c[0]; P.g = c[1]; P.b = c[2]; }
  }
  return out;
}

export function moVisMezclar(A: { [k: string]: moVisCapa }, B: { [k: string]: moVisCapa }, t: number): { [k: string]: moVisCapa } {
  const out: { [k: string]: moVisCapa } = {};
  const u = Math.max(0, Math.min(1, t));
  for (const e of Object.keys(B)) {
    const a = A[e] || moVisIdentidad(), b = B[e], o: any = {};
    for (const k of ["r", "g", "b", "a", "dx", "dy", "fijo"]) o[k] = (a as any)[k] + ((b as any)[k] - (a as any)[k]) * u;
    out[e] = o;
  }
  return out;
}

/** `hacia=a,b&dur=3,6` ⇒ [{a,3},{b,6}]; si faltan duraciones vale la última dada (o 8) */
export function moVisGuion(hacia: string, dur: string): { ruta: string, seg: number }[] {
  const ds = ("" + (dur || "")).split(",").filter((x) => x.trim() != "").map((x) => num(x, 8));
  return ("" + (hacia || "")).split(",").map((x) => x.trim()).filter((x) => x != "")
    .map((ruta, i) => ({ ruta, seg: ds.length ? ds[Math.min(i, ds.length - 1)] : 8 }));
}

function archivo(u: string): string { return ("" + u).split("?")[0].split("/").pop(); }

/**
 * Runtime del player. preparar() antes de cargar el .mol (decide si hay que ir a OTRA escena); arrancar() cuando los efectos
 * existen (aplica el nodo y, si se pidió, la transición).
 */
export class moVisual {
  arbol: any = null;
  pedido: string = "";
  ruta: string = "";
  ctx: moVisContexto = null;
  fxs: any[] = [];
  actual: { [k: string]: moVisCapa } = {};
  private anim: number = 0;
  private mol: string = "";
  private q: URLSearchParams;

  constructor() { try { this.q = new URLSearchParams(window.location.search); } catch (e) { this.q = null; } }

  activo(): boolean { return !!(this.q && this.q.get("visual")); }

  /** true = cargar `mol` acá; false = el player se recarga en otra escena (location.replace) */
  preparar(mol: string): Promise<boolean> {
    this.mol = mol;
    if (!this.activo()) return Promise.resolve(true);
    this.pedido = ("" + this.q.get("visual")).trim();
    this.ctx = moVisContextoDe(this.q.get("ahora") || "");
    const url = moCacheBust(mol.replace(/[^\/]*$/, "") + "visual.json");
    return fetch(url, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((arbol: any) => {
        if (!arbol || !arbol.nodos) { console.warn("moVisual: sin visual.json junto a", mol); return true; }
        this.arbol = arbol;
        this.ruta = this.elegir(this.pedido);
        const n = moVisResolver(arbol, this.ruta);
        if (n.escena && archivo(n.escena) != archivo(mol) && this.q.get("vx") != "1") {
          this.saltar(n.escena);
          return false;
        }
        return true;
      });
  }

  elegir(pedido: string): string {
    if (pedido == "auto") return moVisAuto(this.arbol, this.ctx, false);
    if (pedido == "auto_tema") return moVisAuto(this.arbol, this.ctx, true);
    return moVisExistente(this.arbol.nodos, pedido);
  }

  private saltar(escena: string, visual?: string) {
    const q = new URLSearchParams(window.location.search);
    q.set("mol", escena); q.set("vx", "1");
    if (visual) q.set("visual", visual);
    console.log("moVisual: la ruta", this.ruta, "vive en", escena);
    window.location.replace(window.location.pathname + "?" + q.toString());
  }

  arrancar(console_: any) {
    if (!this.arbol || !console_) return;
    try { this.fxs = (console_.m_EffectManager.m_AllEffects || []).filter((fx: any) => fx && fx.GetLabelName); } catch (e) { this.fxs = []; }
    const n = moVisResolver(this.arbol, this.ruta);
    this.poner(moVisCompilar(n, this.etiquetas()));
    (window as any).moVisual = this;
    this.avisar(n);
    console.log("moVisual:", this.pedido, "⇒", this.ruta, "· cadena", n._cadena.join(" › "), "· hora", this.ctx.hora.toFixed(2), "· luna", this.ctx.luna.toFixed(2));
    const guion = moVisGuion(this.q.get("hacia"), this.q.get("dur"));
    const seguir = () => { const g = guion.shift(); if (g) this.ir(g.ruta, g.seg, seguir); };
    if (guion.length) setTimeout(seguir, 600);
  }

  etiquetas(): string[] { return this.fxs.map((fx: any) => "" + fx.GetLabelName()); }

  private poner(m: { [k: string]: moVisCapa }) {
    this.actual = m;
    for (const fx of this.fxs) { const v = m["" + fx.GetLabelName()]; (fx as any).moVis = v || null; }
  }

  /** pasar a otro nodo interpolando `seg` segundos (misma escena); otra escena ⇒ recarga allá */
  ir(ruta: string, seg: number = 3, alLlegar?: () => void) {
    if (!this.arbol) return;
    const destino = this.elegir(moVisNorm(ruta) == "auto" ? "auto" : ruta);
    const n = moVisResolver(this.arbol, destino);
    if (n.escena && archivo(n.escena) != archivo(this.mol)) { this.ruta = destino; this.saltar(n.escena, destino); return; }
    const A = this.actual, B = moVisCompilar(n, this.etiquetas());
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = reduce ? 0 : Math.max(0, seg) * 1000, id = ++this.anim;
    let ms = 0, antes = performance.now();                       // tiempo ANDADO: en pausa (moTransport) no corre
    this.ruta = destino;
    const paso = () => {
      if (id != this.anim) return;
      const ya = performance.now();
      if (((window as any).moTransport || "play") == "play") ms += ya - antes;
      antes = ya;
      const t = dur ? ms / dur : 1;
      const e = t >= 1 ? 1 : t * t * (3 - 2 * t);
      this.poner(moVisMezclar(A, B, e));
      if (t < 1) requestAnimationFrame(paso); else { this.poner(B); this.avisar(n); if (alLlegar) alLlegar(); }
    };
    paso();
  }

  private avisar(n: any) {
    try {
      if (window.parent && window.parent !== window)
        window.parent.postMessage({ moldeo_visual: { ruta: n._ruta, rama: n._cadena[1] || RAIZ, pedido: this.pedido } }, window.location.origin);
    } catch (e) {}
  }
}

/** lo que leen los efectos en Draw: el multiplicador de la capa o null (sin visual = igual que siempre) */
export function moVisDe(fx: any): moVisCapa { return (fx && fx.moVis) || null; }
