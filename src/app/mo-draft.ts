/**
 * L09 PASO 4b (FCA 13-dic-2026) — EDIT / PLAY / GUARDAR.
 *
 * Tres capas:
 *   1 · Proyecto  = el .mol versionado (lo que ve PLAY, el público, todos). Cambia SÓLO con 💾.
 *   2 · Borrador  = lo movido en EDIT. Se guarda solo en cada cambio: en este navegador (IndexedDB, vence a
 *                   `borrador_dias`) y, si el Lab pasa `?borrador=`, en el server (5 s quieto). Nunca es una versión.
 *   3 · Momento   = lo que se toca en PLAY: efímero, no se registra.
 *
 * Esta clase sólo sabe FOTOGRAFIAR y APLICAR el estado de las capas (.cfg) y guardar/leer el borrador.
 * El flujo (qué se muestra, cuándo se pregunta) lo arma moldeojs-interface.
 *
 * La foto va POR NOMBRE (capa → param → VALs con sus textos; presets con nombre e índices), así que se puede
 * guardar como JSON y aplicar después de recargar. Clave del borrador = el proyecto (ruta del .mol); adentro va
 * `molv`, la versión del .mol sobre la que se hizo: si el proyecto cambió, se ofrece pero no se aplica solo.
 */
import { moPreconfig, moPreconfigParamIndex } from "./mo-pre-config";

const NUMERIC = ["NUM", "CHAR", "INT", "LONG", "FLOAT", "DOUBLE"];
function subText(vb: any): string {
  const t = "" + ((vb.m_XmlAttributes && vb.m_XmlAttributes["type"]) || (vb.GetTypeStr && vb.GetTypeStr()));
  return NUMERIC.indexOf(t) >= 0 ? "" + vb.m_Number : "" + vb.m_Text;
}

export interface DraftParam { cur: number; vals: string[][]; }
export interface DraftLayer { label: string; pre: number; params: { [name: string]: DraftParam }; pres: { name: string, idx: { [p: string]: number } }[]; }
export interface DraftPhoto { v: number; capas: DraftLayer[]; }
export interface DraftRecord { key: string; molv: string; ts: number; data: DraftPhoto; where?: string; }

export class moDraft {
  /** foto del proyecto tal como está guardado (al cargar y después de cada 💾) */
  base: DraftPhoto = null;
  private baseStr: string = "";
  private lastStored: string = "";
  private serverTimer: any = null;
  days: number = 30;
  onServerError: (e: string) => void = null;

  constructor(private fxs: () => any[], public key: string, public molv: string, public serverUrl: string = "") {}

  /* ───────────── foto ───────────── */

  static layerPhoto(fx: any): DraftLayer {
    const cfg = fx.GetConfig();
    const params: { [n: string]: DraftParam } = {};
    for (const P of cfg.m_Params || []) {
      const name = "" + P.GetName();
      if (!name || !P.m_Values) continue;
      params[name] = { cur: P.GetIndexValue(), vals: P.m_Values.map((v: any) => (v.m_List || []).map((vb: any) => subText(vb))) };
    }
    const pres = (cfg.m_PreConfigs || []).filter((p: any) => !p.m_Proposed).map((p: any) => {
      const idx: { [n: string]: number } = {};
      for (const pi of p.m_PreconfIndexes) idx["" + pi.m_ParamName] = pi.m_ValueIndex;
      return { name: "" + (p.m_Name || ""), idx };
    });
    return { label: "" + fx.GetLabelName(), pre: cfg.m_PreconfActual, params, pres };
  }

  photo(): DraftPhoto {
    const capas: DraftLayer[] = [];
    for (const fx of this.fxs()) {
      let cfg: any = null; try { cfg = fx.GetConfig(); } catch (e) {}
      if (!cfg || !cfg.m_Params) continue;
      capas.push(moDraft.layerPhoto(fx));
    }
    return { v: 1, capas };
  }

  /** vuelve UNA capa a la foto (por nombre: lo que no está en la foto queda como está) */
  static applyLayer(fx: any, L: DraftLayer) {
    const cfg = fx.GetConfig();
    for (const name of Object.keys(L.params || {})) {
      const P = cfg.m_ParamsByName ? cfg.m_ParamsByName[name] : null;
      const D = L.params[name];
      if (!P || !P.m_Values || !P.m_Values.length || !D || !Array.isArray(D.vals) || !D.vals.length) continue;
      while (P.m_Values.length < D.vals.length) { if (cfg.CloneValue(P, 0) < 0) break; }
      if (P.m_Values.length > D.vals.length) P.m_Values.length = D.vals.length;
      P.m_Values.forEach((v: any, vi: number) => {
        const tt = D.vals[vi]; if (!tt) return;
        let changed = false;
        (v.m_List || []).forEach((vb: any, si: number) => {
          if (tt[si] !== undefined && subText(vb) !== tt[si]) { vb.SetVal(tt[si]); changed = true; }
        });
        if (changed) fx.ResolveValue(P, vi);
      });
      if (D.cur >= 0 && D.cur < P.m_Values.length) P.SetIndexValue(D.cur);
    }
    const pres = Array.isArray(L.pres) ? L.pres : [];
    cfg.m_PreConfigs = (cfg.m_PreConfigs || []).filter((p: any) => !p.m_Proposed);
    if (cfg.m_PreConfigs.length > pres.length) cfg.m_PreConfigs.length = pres.length;
    pres.forEach((pp, i) => {
      let pre: any = cfg.m_PreConfigs[i];
      if (!pre) {
        pre = new moPreconfig();
        const src: any = cfg.m_PreConfigs[0];
        pre.m_XmlAttributes = src && src.m_XmlAttributes ? Object.assign({}, src.m_XmlAttributes) : null;
        cfg.m_PreConfigs.push(pre);
      }
      pre.m_Name = pp.name;
      const have: { [n: string]: boolean } = {};
      for (const pi of pre.m_PreconfIndexes) {
        const n = "" + pi.m_ParamName; have[n] = true;
        if (pp.idx[n] !== undefined) pi.m_ValueIndex = pp.idx[n];
      }
      for (const n of Object.keys(pp.idx)) {
        if (have[n]) continue;
        const pidx = cfg.GetParamIndex(n); if (pidx < 0) continue;
        const pi = new moPreconfigParamIndex();
        pi.m_ParamName = n; pi.m_ParamIndex = pidx; pi.m_ValueIndex = pp.idx[n];
        pre.m_PreconfIndexes.push(pi);
      }
    });
    /* el índice tal cual la foto (sin presets la consola lo deja en 0): sólo se acota si apunta a un preset que ya no está */
    if (typeof L.pre == "number") cfg.m_PreconfActual = (cfg.m_PreConfigs.length && L.pre >= cfg.m_PreConfigs.length) ? cfg.m_PreConfigs.length - 1 : L.pre;
    if (cfg.m_TransFrom !== undefined) cfg.m_TransFrom = {};
  }

  apply(ph: DraftPhoto): number {
    if (!ph || !Array.isArray(ph.capas)) return 0;
    let n = 0;
    const all = this.fxs();
    for (const L of ph.capas) {
      const fx = all.find((e: any) => ("" + e.GetLabelName()) == L.label);
      if (!fx) continue;
      moDraft.applyLayer(fx, L); n++;
    }
    return n;
  }

  /* ───────────── base y estado ───────────── */

  setBase(ph: DraftPhoto = null) { this.base = ph || this.photo(); this.baseStr = JSON.stringify(this.base); }
  restoreBase(): number { return this.base ? this.apply(this.base) : 0; }
  baseLayer(label: string): DraftLayer { return this.base ? this.base.capas.find((c) => c.label == label) || null : null; }
  /** ¿lo guardado (lo que se ve sin haber llamado nada) ES el preset «name» de la capa? Todos sus params muestran el VAL del preset
   *  (mismo índice o mismos textos). Un preset vacío no coincide con nada. (punto 2 del 4b: el «preset activo» no se adivina) */
  presetShown(label: string, name: string): boolean {
    const B = this.baseLayer(label); if (!B) return false;
    const P = B.pres.find((x) => x.name == name); if (!P) return false;
    const ns = Object.keys(P.idx); if (!ns.length) return false;
    return ns.every((n) => {
      const D = B.params[n]; if (!D) return false;
      const a = D.vals[Math.max(0, D.cur)], b = D.vals[P.idx[n]];
      return !!a && !!b && JSON.stringify(a) === JSON.stringify(b);
    });
  }

  /** ¿lo que se ve difiere de lo guardado? */
  isDirty(ph: DraftPhoto = null): boolean { return JSON.stringify(ph || this.photo()) !== this.baseStr; }
  /** capas que cambiaron respecto de lo guardado */
  changedLabels(ph: DraftPhoto = null): string[] {
    const cur = ph || this.photo(), out: string[] = [];
    for (const L of cur.capas) { const B = this.baseLayer(L.label); if (!B || JSON.stringify(B) !== JSON.stringify(L)) out.push(L.label); }
    return out;
  }

  /* ───────────── los dos guardados del menú 💾 ───────────── */

  /** el VAL activo de cada param en la foto: { nombre: textos } */
  private static activeTexts(L: DraftLayer): { [n: string]: string[] } {
    const out: { [n: string]: string[] } = {};
    for (const n of Object.keys(L.params)) { const D = L.params[n]; const t = D.vals[Math.max(0, D.cur)]; if (t) out[n] = t; }
    return out;
  }
  private static setTexts(fx: any, P: any, vi: number, tt: string[]) {
    const v = P.m_Values[vi]; if (!v) return;
    let ch = false;
    (v.m_List || []).forEach((vb: any, si: number) => { if (tt[si] !== undefined && subText(vb) !== tt[si]) { vb.SetVal(tt[si]); ch = true; } });
    if (ch) fx.ResolveValue(P, vi);
  }
  /** params que difieren de lo guardado pero NO son del preset: van a su VAL activo (como siempre) */
  private static carryLoose(fx: any, cur: { [n: string]: string[] }, base: { [n: string]: string[] }, inPreset: { [n: string]: boolean }) {
    const cfg = fx.GetConfig();
    for (const n of Object.keys(cur)) {
      if (inPreset[n] || JSON.stringify(cur[n]) === JSON.stringify(base[n])) continue;
      const P = cfg.m_ParamsByName[n]; if (!P) continue;
      moDraft.setTexts(fx, P, Math.max(0, P.GetIndexValue()), cur[n]);
    }
  }

  /** «Guardar en «X»»: lo que se ve queda en el preset X; los OTROS presets de la capa vuelven a lo guardado (intactos) */
  saveInto(fx: any, X: number): boolean {
    const cfg = fx.GetConfig(), B = this.baseLayer("" + fx.GetLabelName());
    if (!B || !cfg.m_PreConfigs[X]) return false;
    const C = moDraft.layerPhoto(fx), cur = moDraft.activeTexts(C), base = moDraft.activeTexts(B);
    moDraft.applyLayer(fx, B);
    const pre: any = cfg.m_PreConfigs[X], inPreset: { [n: string]: boolean } = {};
    for (const pi of pre.m_PreconfIndexes) {
      if (pi.m_ParamIndex < 0) continue;
      const n = "" + pi.m_ParamName; inPreset[n] = true;
      const P = cfg.m_Params[pi.m_ParamIndex]; if (!P || !cur[n]) continue;
      const now = P.m_Values[pi.m_ValueIndex];
      if (now && JSON.stringify(now.m_List.map((vb: any) => subText(vb))) === JSON.stringify(cur[n])) continue;
      let vi = pi.m_ValueIndex;
      const shared = cfg.m_PreConfigs.some((o: any, j: number) => j != X && o.m_PreconfIndexes.some((q: any) => ("" + q.m_ParamName) == n && q.m_ValueIndex == vi));
      if (shared) { vi = cfg.CloneValue(P, vi); if (vi < 0) continue; pi.m_ValueIndex = vi; }
      moDraft.setTexts(fx, P, vi, cur[n]);
    }
    moDraft.carryLoose(fx, cur, base, inPreset);
    cfg.SetCurrentPreConf(X, 0);
    return true;
  }

  /** «Guardar como preset nuevo»: un preset más con lo que se ve; el preset de origen vuelve a lo guardado. Devuelve su índice.
   *  from = el preset activo que eligió la interfaz (-1 = ninguno ⇒ el preset nuevo lleva los params cambiados); sin from, el de la foto */
  saveNew(fx: any, name: string, from?: number): number {
    const cfg = fx.GetConfig(), B = this.baseLayer("" + fx.GetLabelName());
    if (!B) return -1;
    const C = moDraft.layerPhoto(fx), cur = moDraft.activeTexts(C), base = moDraft.activeTexts(B);
    moDraft.applyLayer(fx, B);
    const srcI = (typeof from == "number") ? from : ((C.pre >= 0 && cfg.m_PreConfigs[C.pre]) ? C.pre : B.pre);
    const src: any = srcI >= 0 ? cfg.m_PreConfigs[srcI] : null;
    const pre: any = new moPreconfig();
    pre.m_Name = name;
    pre.m_XmlAttributes = src && src.m_XmlAttributes ? Object.assign({}, src.m_XmlAttributes) : (cfg.m_PreConfigs[0] && cfg.m_PreConfigs[0].m_XmlAttributes ? Object.assign({}, cfg.m_PreConfigs[0].m_XmlAttributes) : null);
    const names: string[] = src ? src.m_PreconfIndexes.filter((pi: any) => pi.m_ParamIndex >= 0).map((pi: any) => "" + pi.m_ParamName)
                                : Object.keys(cur).filter((n) => JSON.stringify(cur[n]) !== JSON.stringify(base[n]));
    const inPreset: { [n: string]: boolean } = {};
    for (const n of names) {
      const pidx = cfg.GetParamIndex(n); if (pidx < 0) continue;
      const P = cfg.m_Params[pidx]; inPreset[n] = true;
      const fromVi = src ? src.m_PreconfIndexes.find((q: any) => ("" + q.m_ParamName) == n).m_ValueIndex : Math.max(0, P.GetIndexValue());
      const vi = cfg.CloneValue(P, fromVi); if (vi < 0) continue;
      if (cur[n]) moDraft.setTexts(fx, P, vi, cur[n]);
      const pi = new moPreconfigParamIndex();
      pi.m_ParamName = n; pi.m_ParamIndex = pidx; pi.m_ValueIndex = vi;
      pre.m_PreconfIndexes.push(pi);
    }
    moDraft.carryLoose(fx, cur, base, inPreset);
    cfg.m_PreConfigs.push(pre);
    const ni = cfg.m_PreConfigs.length - 1;
    cfg.SetCurrentPreConf(ni, 0);
    return ni;
  }

  /* ───────────── guardar el borrador ───────────── */

  /** llamar en cada cambio en EDIT: guarda en el navegador ya y en el server cuando queda quieto 5 s */
  store(ph: DraftPhoto = null) {
    ph = ph || this.photo();
    const s = JSON.stringify(ph);
    if (s === this.lastStored) return;
    this.lastStored = s;
    if (s === this.baseStr) { this.clear(); return; }
    const rec: DraftRecord = { key: this.key, molv: this.molv, ts: Date.now(), data: ph };
    moDraft.idbPut(rec).catch(() => { try { localStorage.setItem("moDraft:" + this.key, JSON.stringify(rec)); } catch (e) {} });
    if (this.serverUrl) {
      clearTimeout(this.serverTimer);
      this.serverTimer = setTimeout(() => this.pushServer(rec), moDraft.SERVER_QUIET_MS);
    }
  }
  static SERVER_QUIET_MS = 5000;

  /** manda ya lo pendiente al server (al salir de EDIT, al cerrar la pestaña) */
  flush() {
    if (!this.serverTimer || !this.serverUrl) return;
    clearTimeout(this.serverTimer); this.serverTimer = null;
    try { const rec = JSON.parse(this.lastStored); this.pushServer({ key: this.key, molv: this.molv, ts: Date.now(), data: rec }); } catch (e) {}
  }

  private pushServer(rec: DraftRecord) {
    this.serverTimer = null;
    this.rpc({ op: "set", data: rec.data, molv: rec.molv === "" ? null : Number(rec.molv) })
      .then((r) => { if (!r.ok && this.onServerError) this.onServerError(r.error || "error"); })
      .catch(() => { if (this.onServerError) this.onServerError("sin conexión"); });
  }

  clear() {
    clearTimeout(this.serverTimer); this.serverTimer = null;
    this.lastStored = this.baseStr;
    moDraft.idbDel(this.key).catch(() => {});
    try { localStorage.removeItem("moDraft:" + this.key); } catch (e) {}
    if (this.serverUrl) this.rpc({ op: "clear" }).catch(() => {});
  }

  /** después de un 💾: lo guardado es la base nueva y el borrador ya no existe (mol-save borra el del server) */
  saved() { this.setBase(); clearTimeout(this.serverTimer); this.serverTimer = null; this.lastStored = this.baseStr;
    moDraft.idbDel(this.key).catch(() => {}); try { localStorage.removeItem("moDraft:" + this.key); } catch (e) {} }

  /** el borrador guardado más reciente (navegador o server), o null. Vencidos se borran. */
  load(): Promise<DraftRecord> {
    const maxAge = Math.max(1, this.days) * 86400000, now = Date.now();
    const local = moDraft.idbGet(this.key).catch(() => null).then((r: DraftRecord) => {
      if (!r) { try { const t = localStorage.getItem("moDraft:" + this.key); r = t ? JSON.parse(t) : null; } catch (e) { r = null; } }
      if (r && now - r.ts > maxAge) { moDraft.idbDel(this.key).catch(() => {}); try { localStorage.removeItem("moDraft:" + this.key); } catch (e) {} return null; }
      if (r) r.where = "navegador";
      return r;
    });
    const server = !this.serverUrl ? Promise.resolve(null) : this.rpc({ op: "get" }).then((r: any) => {
      if (!r || !r.ok || !r.draft || !r.draft.data) return null;
      const ts = Date.parse(("" + r.draft.ts).replace(" ", "T") + "Z");
      return { key: this.key, molv: r.draft.molv === null || r.draft.molv === undefined ? "" : "" + r.draft.molv, ts: isNaN(ts) ? 0 : ts, data: r.draft.data, where: "server" } as DraftRecord;
    }).catch(() => null);
    return Promise.all([local, server]).then(([a, b]) => {
      const best = (a && b) ? (a.ts >= b.ts ? a : b) : (a || b);
      if (!best || !best.data || !Array.isArray(best.data.capas)) return null;
      if (JSON.stringify(best.data) === this.baseStr && best.molv == this.molv) { this.clear(); return null; }
      this.lastStored = JSON.stringify(best.data);
      return best;
    });
  }

  private rpc(params: any): Promise<any> {
    return fetch(this.serverUrl, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
      body: JSON.stringify({ jsonrpc: "2.0", method: "call", params }) })
      .then((r) => r.json()).then((j) => (j && j.result) || { ok: false, error: (j && j.error && j.error.message) || "error" });
  }

  /* ───────────── IndexedDB (un store, clave = proyecto) ───────────── */

  private static dbp: Promise<IDBDatabase> = null;
  private static db(): Promise<IDBDatabase> {
    if (!moDraft.dbp) moDraft.dbp = new Promise((res, rej) => {
      try {
        const rq = indexedDB.open("moldeojs-borradores", 1);
        rq.onupgradeneeded = () => { const d = rq.result; if (!d.objectStoreNames.contains("b")) d.createObjectStore("b", { keyPath: "key" }); };
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => rej(rq.error);
      } catch (e) { rej(e); }
    });
    return moDraft.dbp;
  }
  private static tx(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<any> {
    return moDraft.db().then((d) => new Promise((res, rej) => {
      const t = d.transaction("b", mode), rq = fn(t.objectStore("b"));
      rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
    }));
  }
  static idbGet(key: string): Promise<DraftRecord> { return moDraft.tx("readonly", (s) => s.get(key)); }
  static idbPut(rec: DraftRecord): Promise<any> { return moDraft.tx("readwrite", (s) => s.put(rec)); }
  static idbDel(key: string): Promise<any> { return moDraft.tx("readwrite", (s) => s.delete(key)); }
}
