/*
 * COMENTAR SIN CASCO: el mismo comentario del Forest, escrito, desde la computadora o el teléfono. Va por la misma ruta y con el mismo permiso que
 * el del casco (`/moldeo/editable`); a quien el servidor no deja comentar, el botón no le aparece. Cuelga del árbol o la pieza que se elija:
 * arranca en la ficha abierta o, si no hay, en el árbol que se tiene enfrente. Al enviarlo sale la burbuja y nace su flor.
 */
import { Pendientes } from "./bosque3d-pendiente";
export const RUTA = "/my/studio/forest", SECCION = "forest.vr";

/** quien dejó el Forest abierto un día entero ya no está adentro: reintentar no alcanza, hay que volver a entrar */
const VENCIDA = "sesion vencida";
export const vencio = (e: any) => String(e && e.message || e).indexOf(VENCIDA) >= 0;
/** por qué no salió. Si venció la sesión, dice qué hacer y deja el enlace */
export function explicar(mal: HTMLElement, e: any, otro: string) {
  mal.textContent = vencio(e) ? "Tu sesión venció. Queda guardado en este aparato. " : otro; mal.style.display = ""; if (!vencio(e)) return;
  const a = document.createElement("a"); a.href = "/web/login?redirect=" + encodeURIComponent(RUTA); a.target = "_top"; a.textContent = "Entrar de nuevo"; a.style.cssText = "display:inline-block;padding:10px 0;color:#8ff0d8;text-decoration:underline"; mal.appendChild(a);
}
/** ruta json de Odoo */
export function llamar(ruta: string, params: any): Promise<any> {
  const body = JSON.stringify({ jsonrpc: "2.0", method: "call", params }), A = (window as any).AbortController, corte = A ? new A() : null, pide: any = { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body }; if (corte) pide.signal = corte.signal;
  // una red que se cuelga dejaba «Enviando…» para siempre. Se espera 45 s, más lo que tarde en subir a 20 KB por segundo
  const reloj = corte ? setTimeout(() => corte.abort(), 45000 + body.length / 20) : 0, listo = () => clearTimeout(reloj as any);
  return fetch(ruta, pide).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((j) => { if (j.error && (j.error.code == 100 || /session.?expired/i.test(j.error.message || ""))) throw new Error(VENCIDA); if (j.error) throw new Error((j.error.data && j.error.data.message) || j.error.message || "error"); if (j.result && j.result.error) throw new Error(j.result.error); return j.result; }).then((x) => { listo(); return x; }, (e) => { listo(); throw e; });
}
/** la misma carta lleva la misma clave hasta que se sabe que llegó: si se cortó la respuesta y se reintenta, el servidor la reconoce y no la duplica */
const claves: any = {};
export function crear(params: any): Promise<any> {
  const q = params.client_key ? "" : JSON.stringify([params.model, params.res_id, params.parent_id, params.quote, params.body]); if (q) params.client_key = claves[q] = claves[q] || Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  return llamar("/moldeo/editable/comment/create", params).then((r) => { if (q) delete claves[q]; return r; });
}
/** ¿el servidor deja comentar a esta persona? null = no. Se pregunta una vez, para la pantalla y para el casco */
let permiso: Promise<any> = null;
export function pagina(): Promise<any> { return permiso = permiso || llamar("/moldeo/editable/ui/page", { path: RUTA, sections: [{ key: SECCION, label: "Adentro del Forest, con el casco" }] }).then((p) => p && p.id ? p : null, (): any => null); }

export class Comentar {
  private pag: any = null; private consulta = false; private boton: HTMLElement = null; private forma: HTMLElement = null; private timbre: any = 0;
  pend: Pendientes;   // lo grabado y sin enviar
  constructor(private B: any) { this.pend = new Pendientes(B); const v = (window as any).visualViewport, q = () => this.acomodar(); if (v) { v.addEventListener("resize", q); v.addEventListener("scroll", q); } window.addEventListener("focusin", q); }
  /** con el teclado del teléfono abierto queda poca pantalla: la ficha la usa entera y se corre hasta lo que se está escribiendo */
  private acomodar() {
    const v = (window as any).visualViewport, a = document.activeElement as HTMLElement; if (!v) return;
    for (const id of ["bosque3d-escribir", "bosque3d-ficha"]) {
      const p = document.getElementById(id); if (!p) continue; const si = v.height < 560 && a && a.tagName == "TEXTAREA" && p.contains(a);
      if (si) { p.style.top = v.offsetTop + 8 + "px"; p.style.maxHeight = v.height - 16 + "px"; const b = a.closest("form").querySelector("button[type=submit]"); if (b) b.scrollIntoView({ block: "nearest" }); a.scrollIntoView({ block: "nearest" }); p.dataset.teclado = "1"; }
      else if (p.dataset.teclado) { delete p.dataset.teclado; p.style.top = "20px"; p.style.maxHeight = "calc(100vh - 110px)"; }
    }
  }
  /** con cada Forest cargado: pregunta una vez y muestra el botón sólo si se puede */
  poner() {
    if (!/^(https?:\/\/[^\/]+)?\/my\/studio\//.test("" + this.B.datosUrl)) return;   // sólo los Forests del Studio
    if (!this.consulta) { this.consulta = true; pagina().then((p) => { this.pag = p; this.poner(); }); return; }
    if (!this.pag || this.boton || this.B.soySalida) return; const b = this.boton = document.createElement("button"); b.id = "bosque3d-comentar"; b.textContent = "Comentar";
    b.style.cssText = "position:fixed;right:16px;top:16px;z-index:40;min-height:44px;border:0;border-radius:22px;padding:10px 18px;background:rgba(11,21,27,.86);color:#eef9f6;font:500 14px/1.2 system-ui,sans-serif;cursor:pointer"; b.title = "Dejar un comentario en un árbol o en todo el Forest"; b.onclick = () => this.abrir(null); document.body.appendChild(b); this.pend.mostrar();
  }
  /** en el casco lo HTML no se ve, y con una obra a pantalla completa estorba */
  mostrar(si: boolean) { if (this.boton) { const v = si && !this.forma ? "" : "none"; if (this.boton.style.display != v) this.boton.style.display = v; } if (!si && this.forma) this.cerrar(); }
  /** el botón de una ficha: comenta sobre eso */
  enFicha(p: HTMLElement, en: any) {
    if (!this.pag || !en || !(en.arbol > 0)) return; const b = document.createElement("button"); b.textContent = "Comentar"; b.className = "bosque3d-comentar"; b.style.cssText = "display:block;margin-top:12px;min-height:44px;border:1px solid #3c5a5c;border-radius:22px;padding:8px 18px;background:none;color:#d6efe9;font:inherit;cursor:pointer"; b.onclick = () => this.abrir(en); p.appendChild(b);
  }
  /** contestar un hilo desde su ficha. `deja` = [modelo, id] de donde cuelga: lo manda el servidor sólo a quien puede */
  /** lo escrito y no enviado queda en el aparato, por cuenta: un teléfono recarga la página solo cuando se pasa a otra aplicación. `cual` = el hilo que se responde; "" = comentario nuevo */
  private escrito: any = {};
  private memo(cual: any, v?: string): string {
    const D = this.B.datos || {}, k = "moEscrito:" + (D.cuenta || "") + ":" + cual;
    try { if (v === undefined) return window.localStorage.getItem(k) || ""; if (v.trim()) window.localStorage.setItem(k, v); else window.localStorage.removeItem(k); return v; } catch (e) { /* modo privado: vive lo que viva la página */ if (v === undefined) return this.escrito[k] || ""; this.escrito[k] = v; return v; }
  }
  private get borrador(): string { return this.memo(""); }
  private set borrador(v: string) { this.memo("", v); }
  responder(p: HTMLElement, s: any) {
    if (!Array.isArray(s.deja)) return; const nuevo = (t: string, css: string, txt = "", de: HTMLElement = p) => { const e: any = document.createElement(t); e.style.cssText = css; if (txt) e.textContent = txt; de.appendChild(e); return e; };
    const caja = nuevo("div", "margin:6px 0 0"), abre = nuevo("button", "min-height:44px;padding:8px 0;border:0;background:none;color:#8ff0d8;font:inherit;text-decoration:underline;cursor:pointer", "Responder", caja); abre.className = "bosque3d-responder";
    const escribir = () => {
      abre.style.display = "none"; const f: HTMLFormElement = nuevo("form", "margin:4px 0 0", "", caja), t: HTMLTextAreaElement = nuevo("textarea", "display:block;width:100%;box-sizing:border-box;min-height:72px;resize:vertical;margin:0 0 8px;border:1px solid #3c5a5c;border-radius:8px;background:#101e25;color:#f1fbf8;font:400 16px/1.4 system-ui,sans-serif;padding:10px", "", f); t.maxLength = 4000; t.value = this.memo(s.id); t.setAttribute("aria-label", "Respuesta a " + (s.q || "este comentario"));
      const mal = nuevo("p", "margin:0 0 8px;color:#ffb3a4;display:none", "", f); mal.setAttribute("role", "alert"); const b: HTMLButtonElement = nuevo("button", "min-height:44px;border:0;border-radius:22px;padding:10px 22px;background:#e8f7c8;color:#10200a;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer", "Responder", f); b.type = "submit";
      t.oninput = () => { this.memo(s.id, t.value); b.disabled = !t.value.trim(); b.style.opacity = b.disabled ? ".5" : "1"; }; t.oninput(null); t.onkeydown = (e) => { if (e.key == "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!b.disabled) b.click(); } };
      f.onsubmit = (e) => { e.preventDefault(); const txt = t.value.trim(); if (!txt || b.disabled) return; b.disabled = true; b.textContent = "Enviando…"; mal.style.display = "none";
        crear({ model: s.deja[0], res_id: s.deja[1], parent_id: s.id, body: txt, url: RUTA, client_info: window.innerWidth + "\u00d7" + window.innerHeight }).then(() => { this.memo(s.id, ""); f.remove(); abre.style.display = ""; const q = document.createElement("p"); q.style.cssText = "margin:6px 0 6px 14px;overflow-wrap:anywhere;white-space:pre-line"; q.textContent = "Vos: " + txt; caja.insertBefore(q, abre); abre.focus({ preventScroll: true }); this.avisar("Respuesta enviada"); this.B.refrescar(true); },
          (r) => { console.warn("bosque3d: no se pudo responder: " + r); b.disabled = false; b.textContent = "Responder"; explicar(mal, r, "No se pudo enviar. Lo que escribiste sigue acá: probá de nuevo."); }); };
    };
    abre.type = "button"; abre.onclick = () => { escribir(); caja.querySelector("textarea").focus({ preventScroll: true }); caja.scrollIntoView({ block: "nearest" }); }; if (this.memo(s.id)) escribir();
  }
  /** el árbol que se tiene enfrente */
  private enfrente(): any {
    const B = this.B; let r: any = null, m = .6; if (B.vuela && B.vuela.lejos) return null;
    for (const o of B.T) { if (!o.A || !(o.d.proyecto > 0)) continue; const x = o.x - B.pos.x, z = o.z - B.pos.z, a = Math.atan2(-x, -z) - B.yaw, g = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * (1 + Math.hypot(x, z) * .02); if (g < m) { m = g; r = { arbol: o.d.proyecto, pieza: 0 }; } }
    return r;
  }
  abrir(en: any) {
    this.B.cerrar(); this.cerrar(); en = en || this.enfrente(); const p = this.forma = document.createElement("form"), nuevo = (t: string, css: string, txt = "", de: HTMLElement = p) => { const e: any = document.createElement(t); e.style.cssText = css; if (txt) e.textContent = txt; de.appendChild(e); return e; };
    p.id = "bosque3d-escribir"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Comentar"); p.style.cssText = "position:fixed;right:20px;top:20px;width:min(340px,calc(100vw - 40px));max-height:calc(100vh - 110px);overflow:auto;box-sizing:border-box;background:#0b151b;color:#d6efe9;border-radius:12px;padding:18px 20px 20px;font:400 14px/1.45 system-ui,sans-serif;z-index:51";
    const campo = "display:block;width:100%;box-sizing:border-box;margin:4px 0 12px;border:1px solid #3c5a5c;border-radius:8px;background:#101e25;color:#f1fbf8;font:400 16px/1.4 system-ui,sans-serif;padding:10px";
    nuevo("h2", "margin:0 32px 12px 0;font-size:19px;line-height:1.25;font-weight:650;color:#f1fbf8", "Comentar"); const x = nuevo("button", "position:absolute;right:4px;top:4px;width:44px;height:44px;background:none;border:0;color:inherit;font-size:20px;cursor:pointer", "×"); x.type = "button"; x.setAttribute("aria-label", "Cerrar"); x.onclick = () => this.cerrar();
    const l = nuevo("label", "display:block", "Sobre"), s: HTMLSelectElement = nuevo("select", campo + ";min-height:44px;-webkit-appearance:none;appearance:none;padding-right:36px;background:#101e25 url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23f1fbf8' stroke-width='2'/%3E%3C/svg%3E\") no-repeat right 12px center" /* sin esto Safari lo pinta blanco con letra blanca */, "", l), op = (v: string, t: string) => { const o = document.createElement("option"); o.value = v; o.textContent = t; s.appendChild(o); };
    const D = this.B.datos, A = D.arboles.filter((a: any) => a.proyecto > 0), de = en && A.filter((a: any) => a.proyecto == en.arbol)[0], z = de && en.pieza && de.piezas.filter((q: any) => q.id == en.pieza)[0];
    if (z) op(de.proyecto + ":" + z.id, z.n + " (" + de.nombre + ")"); for (const a of A) op(a.proyecto + ":0", a.nombre); op("0:0", "Todo el Forest"); s.value = z ? de.proyecto + ":" + z.id : de ? de.proyecto + ":0" : "0:0";
    const quien = nuevo("p", "margin:-6px 0 12px;font-size:12.5px;color:#a9c6c2"), dice = () => { quien.textContent = s.value == "0:0" ? "Lo leen vos y el equipo de Moldeo." : "Lo leen quienes ven ese proyecto y el equipo de Moldeo."; }; s.onchange = dice; dice();
    const k = nuevo("label", "display:block", "Comentario"), t: HTMLTextAreaElement = nuevo("textarea", campo + ";min-height:96px;resize:vertical", "", k); t.value = this.borrador; t.maxLength = 4000; t.oninput = () => { this.borrador = t.value; b.disabled = !t.value.trim(); b.style.opacity = b.disabled ? ".5" : "1"; };
    const mal = nuevo("p", "margin:0 0 10px;color:#ffb3a4;display:none"); mal.setAttribute("role", "alert"); const b: HTMLButtonElement = nuevo("button", "min-height:44px;border:0;border-radius:22px;padding:10px 22px;background:#e8f7c8;color:#10200a;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer", "Enviar"); b.type = "submit"; t.oninput(null);
    p.onkeydown = (e) => { if (e.key == "Escape") { e.stopPropagation(); this.cerrar(); } else if (e.key == "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!b.disabled) b.click(); } };
    p.onsubmit = (e) => {
      e.preventDefault(); const txt = t.value.trim(), [a, q] = s.value.split(":").map(Number), n = s.options[s.selectedIndex].textContent; if (!txt || b.disabled) return; b.disabled = true; b.textContent = "Enviando…"; mal.style.display = "none"; const lugar = "Adentro del Forest, en pantalla";
      crear({ model: this.pag.model, res_id: this.pag.id, param: SECCION, body: txt, quote: a ? "Sobre «" + n + "» · " + lugar : lugar, url: RUTA + (a ? "?arbol=" + a + (q ? "&pieza=" + q : "") : ""), client_info: window.innerWidth + "\u00d7" + window.innerHeight, media: [] })
        .then(() => { this.borrador = ""; if (this.forma == p) this.cerrar(); this.avisar("Comentario enviado"); this.B.refrescar(true); }, (r) => { console.warn("bosque3d: no se pudo comentar: " + r); b.disabled = false; b.textContent = "Enviar"; explicar(mal, r, "No se pudo enviar. Lo que escribiste sigue acá: probá de nuevo."); });
    };
    document.body.appendChild(p); t.focus({ preventScroll: true });
  }
  private avisar(t: string) { clearTimeout(this.timbre); let e = document.getElementById("bosque3d-dicho"); if (!e) { e = document.createElement("div"); e.id = "bosque3d-dicho"; e.setAttribute("role", "status"); e.style.cssText = "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:52;padding:12px 18px;border-radius:12px;background:#e8f7c8;color:#10200a;font:500 14px/1.3 system-ui,sans-serif"; document.body.appendChild(e); } e.textContent = t;
    let y = 16; [].forEach.call(document.querySelectorAll(".mo-vr,.mo-vr-cuarto"), (b: HTMLElement) => { const r = b.getBoundingClientRect(); if (r.height && r.top < 140) y = Math.max(y, r.bottom + 10); }); e.style.top = y + "px"; // en el navegador del casco, debajo de «Entrar en VR»: esos botones van por encima y lo tapaban
    this.timbre = setTimeout(() => e.remove(), 3500); }
  cerrar() { if (this.forma) { this.forma.remove(); this.forma = null; } }
}
