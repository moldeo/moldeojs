/*
 * LO QUE SE GRABÓ Y NO SE ENVIÓ (31-dic-2026: un video quedó con «Enviar / Descartar» en pantalla y el casco apagado; al salir del modo VR se perdía).
 * Lo grabado se guarda en el propio aparato (IndexedDB) y la página lo ofrece: Enviar o Descartar. Sale de ahí sólo cuando se envió o se descartó.
 * No viaja a ningún lado hasta que la persona lo envía. `cuenta`: si en ese aparato entra otra cuenta, no se le muestra.
 */
import { llamar } from "./bosque3d-comentar";
const mmss = (s: number) => Math.floor(s / 60) + ":" + ("0" + Math.floor(s % 60)).slice(-2);
export interface Carta { id: string; cuenta: string; fecha: number; params: any; }

export class Pendientes {
  private abre: Promise<any> = null; private caja: HTMLElement = null; private turno = 0;
  constructor(private B: any) {}
  private con(modo: string, que: (s: any) => any): Promise<any> {
    this.abre = this.abre || new Promise((si, no) => { const r = window.indexedDB.open("mo-forest", 1); r.onupgradeneeded = () => r.result.createObjectStore("pendiente", { keyPath: "id" }); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
    return this.abre.then((db: any) => new Promise((si, no) => { const t = db.transaction("pendiente", modo), r = que(t.objectStore("pendiente")); t.oncomplete = () => si(r.result); t.onerror = t.onabort = () => no(t.error); }));
  }
  private cuenta(): string { const D = this.B.datos || {}; return "" + (D.cuenta || ""); }
  nuevo(): string { return Date.now() + "-" + Math.random().toString(36).slice(2, 8); }
  /** guarda o pisa. Si el aparato no deja (sin lugar, modo privado) se avisa en la consola y todo sigue como antes */
  guardar(id: string, params: any): Promise<void> { return this.con("readwrite", (s) => s.put({ id, cuenta: this.cuenta(), fecha: Date.now(), params })).catch((e) => console.warn("bosque3d: no pude guardar lo grabado: " + e)); }
  borrar(id: string): Promise<void> { return this.con("readwrite", (s) => s.delete(id)).catch((e) => console.warn("bosque3d: " + e)); }
  /** el cartel de la página, con lo más viejo primero */
  mostrar() {
    const n = ++this.turno; if (!window.indexedDB) return;
    this.con("readonly", (s) => s.getAll()).then((L: Carta[]) => { if (n != this.turno) return; this.sacar(); L = (L || []).filter((c) => c.cuenta == this.cuenta()).sort((a, b) => a.fecha - b.fecha); if (L.length) this.pintar(L[0], L.length); }, (e) => console.warn("bosque3d: " + e));
  }
  private sacar() { if (this.caja) { this.caja.remove(); this.caja = null; } }
  private pintar(c: Carta, cuantos: number) {
    const p = this.caja = document.createElement("div"), nuevo = (t: string, css: string, txt = "", de: HTMLElement = p) => { const e: any = document.createElement(t); e.style.cssText = css; if (txt) e.textContent = txt; de.appendChild(e); return e; };
    p.id = "bosque3d-pendiente"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Sin enviar"); p.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100001;width:min(420px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;background:#0b151b;color:#d6efe9;border-radius:14px;padding:20px;font:400 15px/1.45 system-ui,sans-serif";
    const M: any[] = c.params.media || [], v = M.filter((m) => m.kind == "video")[0], a = M.filter((m) => m.kind == "audio")[0], f = M.filter((m) => m.kind == "capture")[0], d = new Date(c.fecha);
    nuevo("h2", "margin:0 0 6px;font-size:19px;line-height:1.25;font-weight:650;color:#f1fbf8", v ? "Quedó un video sin enviar" : "Quedó un comentario sin enviar");
    nuevo("p", "margin:0 0 12px;color:#a9c6c2", d.toLocaleDateString("es", { day: "numeric", month: "long" }) + ", " + d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) + (v || a ? " · " + mmss((v || a).secs || 0) : "") + (cuantos > 1 ? " · 1 de " + cuantos : ""));
    if (f) { const i = nuevo("img", "display:block;width:100%;border-radius:8px;margin:0 0 10px"); i.src = f.data; i.alt = "La foto del comentario"; }
    for (const m of [v, a]) if (m) { const e = nuevo(m == v ? "video" : "audio", "display:block;width:100%;max-height:44vh;border-radius:8px;margin:0 0 10px"); e.controls = true; e.setAttribute("playsinline", ""); e.src = m.data; }
    const mal = nuevo("p", "margin:0 0 10px;color:#ffb3a4;display:none"); mal.setAttribute("role", "alert"); const fila = nuevo("div", "display:flex;gap:10px;flex-wrap:wrap"), bt = (t: string, css: string) => { const b = nuevo("button", "min-height:48px;border-radius:24px;padding:10px 24px;font:600 15px/1.2 system-ui,sans-serif;cursor:pointer;" + css, t, fila); b.type = "button"; return b; };
    const si = bt("Enviar", "border:0;background:#e8f7c8;color:#10200a"), no = bt("Descartar", "border:1px solid #3c5a5c;background:none;color:#d6efe9"), luego = bt("Después", "border:0;background:none;color:#a9c6c2;padding:10px 8px");
    si.onclick = () => { si.disabled = no.disabled = true; si.textContent = "Enviando…"; mal.style.display = "none"; llamar("/moldeo/editable/comment/create", c.params).then(() => this.borrar(c.id)).then(() => { this.B.refrescar(true); this.mostrar(); }, (e) => { console.warn("bosque3d: no se pudo enviar: " + e); si.disabled = no.disabled = false; si.textContent = "Reintentar"; mal.textContent = "No se pudo enviar. Sigue guardado en este aparato."; mal.style.display = ""; }); };
    let duda = false; no.onclick = () => { if (!duda) { duda = true; no.textContent = "¿Seguro? Se borra"; return; } this.borrar(c.id).then(() => this.mostrar()); };
    luego.onclick = () => this.sacar(); document.body.appendChild(p);
  }
}
