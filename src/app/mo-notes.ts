/**
 * L09 PASO 5 (FCA 8-dic-2026) — anotaciones sobre el lienzo, como «✎ Anotar» de /ldp/escribir.
 *
 * «quiero agregar comentarios en el moldeojs estilo anotaciones de ldp escribir pero para el proyecto L09»
 *
 * - El Lab pasa `&notas=/e/<slug>/notas` SÓLO a quien puede anotar (el equipo del proyecto). Sin ese
 *   parámetro no existe nada de esto; en la pestaña `role=player` tampoco.
 * - «✎ Anotar»: se dibuja un área sobre el lienzo a mano alzada (Douglas-Peucker al soltar) o «⬠» vértice
 *   por vértice (toque corto = punto; tocar el primero, ✓ o Enter cierra; ↶/Backspace quita; ✕/Esc cancela).
 *   Al cerrar el área se pide la nota. Un área por vez: guardar o cancelar apaga el modo.
 * - Coordenadas del LIENZO normalizadas 0..1 (y hacia abajo): el área queda en su lugar tras recargar,
 *   en otra pantalla o con la tablet girada.
 * - Parámetros (los manda el Lab, default entre paréntesis): `ancla` (lienzo_estado) · `visible_en` (edit) ·
 *   `pausa` (sí: dibujar congela el tiempo) · `captura` (sí: cada nota guarda un cuadro chico del lienzo).
 * - Hilo: responder · resolver/reabrir · editar y borrar lo propio · «↺ ver como estaba» = vuelve preset y
 *   valores de cada capa a la foto de la nota, por el mismo camino que la esfera (se deshace con ↶). NO guarda
 *   nada en el proyecto: eso sigue siendo sólo 💾.
 */

export interface moNote {
  id: number; parent_id: number | false; body: string;
  area: { type: string, coordinates: number[][][] } | null;
  estado: any; mol_version: number; captura: boolean; resolved: boolean; edited: boolean;
  author: string; mine: boolean; date: string;
}

type Pt = { x: number, y: number };   /** px relativos al lienzo */

const NS = "http://www.w3.org/2000/svg";

function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 4) return pts;
  const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  let imax = 0, dmax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d = L ? Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / L : Math.hypot(p.x - a.x, p.y - a.y);
    if (d > dmax) { dmax = d; imax = i; }
  }
  if (dmax <= eps) return [a, b];
  const l = simplify(pts.slice(0, imax + 1), eps), r = simplify(pts.slice(imax), eps);
  return l.slice(0, -1).concat(r);
}

export class moNotes {
  url: string;
  cfg = { ancla: "lienzo_estado", visible_en: "edit", pausa: true, captura: true };
  notes: moNote[] = [];
  ready: boolean = false;
  error: string = "";
  editMode: boolean = false;
  open: boolean = false;                 /** panel abierto */
  mode: "" | "mano" | "poli" = "";       /** dibujando un área */
  selected: number = null;
  showResolved: boolean = false;

  /* lo que pone la interfaz */
  canvas: () => HTMLCanvasElement = () => document.querySelector("canvas");
  snapshot: () => any = () => null;
  restore: (estado: any) => string = () => "";
  pause: () => boolean = () => false;      /** devuelve true si ESTE llamado pausó (para reanudar después) */
  resume: () => void = () => {};
  onChange: () => void = null;

  private wrap: HTMLDivElement;
  private svg: SVGSVGElement;
  private gAreas: SVGGElement;
  private gDraw: SVGGElement;
  private badges: HTMLDivElement;
  private panel: HTMLDivElement;
  private polibar: HTMLDivElement;
  private paused: boolean = false;
  private rect: DOMRect = null;
  /* área en curso */
  private stroke: Pt[] = [];
  private strokeId: number = null;
  private poly: Pt[] = [];
  private tap: { id: number, x: number, y: number, t: number } = null;
  private hover: Pt = null;
  private draft: { area: any, estado: any, captura: string, text: string, err: string, busy: boolean } = null;
  private replyTo: number = null;
  private replyText: string = "";
  private editing: number = null;
  private editText: string = "";
  private msg: { [id: number]: string } = {};

  constructor(url: string) {
    this.url = url;
    moNotes.css();
    this.wrap = document.createElement("div");
    this.wrap.className = "moNotes";
    this.wrap.setAttribute("data-html2canvas-ignore", "");
    this.svg = document.createElementNS(NS, "svg") as SVGSVGElement;
    this.svg.setAttribute("viewBox", "0 0 1 1");
    this.svg.setAttribute("preserveAspectRatio", "none");
    this.gAreas = document.createElementNS(NS, "g") as SVGGElement;
    this.gDraw = document.createElementNS(NS, "g") as SVGGElement;
    this.svg.appendChild(this.gAreas); this.svg.appendChild(this.gDraw);
    this.badges = document.createElement("div");
    this.badges.className = "moNotesBadges";
    this.wrap.appendChild(this.svg); this.wrap.appendChild(this.badges);
    document.body.appendChild(this.wrap);
    this.panel = document.createElement("div");
    this.panel.className = "moNotesPanel";
    this.panel.setAttribute("data-html2canvas-ignore", "");
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.polibar = document.createElement("div");
    this.polibar.className = "moNotesPolibar";
    this.polibar.setAttribute("data-html2canvas-ignore", "");
    this.polibar.hidden = true;
    this.hookDraw();
    window.addEventListener("resize", () => this.place());
    window.addEventListener("keydown", (e) => this.key(e));
    setInterval(() => this.place(), 700);    /* el lienzo puede cambiar de tamaño sin resize (pantalla completa, barra del celu) */
  }

  /* ───────────────────────── servidor ───────────────────────── */

  private rpc(params: any): Promise<any> {
    return fetch(this.url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", method: "call", params }) })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((j) => {
        if (j.error) throw new Error((j.error.data && j.error.data.message) || j.error.message || "error");
        if (!j.result || !j.result.ok) throw new Error((j.result && j.result.error) || "error");
        return j.result;
      });
  }

  load(): Promise<void> {
    return this.rpc({ op: "list" }).then((r) => {
      this.cfg = Object.assign(this.cfg, r.cfg || {});
      this.notes = r.notes || [];
      this.ready = true; this.error = "";
      this.render();
    }, (e) => { this.ready = false; this.error = e.message; this.changed(); });
  }

  /* ───────────────────────── estado visible ───────────────────────── */

  visible(): boolean { return this.ready && (this.editMode || this.cfg.visible_en == "edit_play"); }
  roots(): moNote[] { return this.notes.filter((n) => !n.parent_id); }
  openCount(): number { return this.roots().filter((n) => !n.resolved).length; }
  usesArea(): boolean { return this.cfg.ancla != "estado"; }
  usesEstado(): boolean { return this.cfg.ancla != "lienzo"; }

  setEdit(on: boolean) {
    this.editMode = on;
    if (!this.visible()) { this.stopDrawing(); this.open = false; this.draft = null; }
    this.render();
  }

  /** botón «✎ Anotar» de la barra: abre el panel y arranca a dibujar; si ya estaba abierto, cierra todo */
  toggle() {
    if (!this.visible()) return;
    if (this.open) { this.close(); return; }
    this.open = true;
    this.start(this.usesArea() ? "mano" : "");   /* como en /ldp/escribir: «✎ Anotar» ya deja dibujar */
    this.render();
  }

  close() {
    this.stopDrawing(); this.discardDraft();
    this.open = false; this.selected = null; this.replyTo = null; this.editing = null;
    this.render();
  }

  /** «✎ mano» / «⬠ polígono» (tocar el mismo otra vez lo apaga). Sin área (ancla=estado) abre la nota directo. */
  start(kind: "" | "mano" | "poli") {
    this.discardDraft();
    if (!this.usesArea()) { this.openDraft(null); return; }
    if (!kind || this.mode == kind) { this.stopDrawing(); this.release(); this.render(); return; }
    this.stopDrawing();
    this.mode = kind; this.selected = null;
    if (this.cfg.pausa && !this.paused) this.paused = this.pause();
    this.render();
  }

  private stopDrawing() {
    this.mode = ""; this.stroke = []; this.strokeId = null; this.poly = []; this.hover = null; this.tap = null;
    this.gDraw.textContent = "";
  }

  private release() { if (this.paused) { this.paused = false; this.resume(); } }

  private changed() { if (this.onChange) this.onChange(); }

  /* ───────────────────────── geometría ───────────────────────── */

  private place() {
    const cv = this.canvas();
    const r = cv ? cv.getBoundingClientRect() : null;
    if (!r || !r.width) { this.wrap.style.display = "none"; return; }
    const p = this.rect;
    if (!p || p.left != r.left || p.top != r.top || p.width != r.width || p.height != r.height) {
      this.rect = r;
      Object.assign(this.wrap.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    }
    this.wrap.style.display = this.visible() ? "" : "none";
  }

  private local(e: PointerEvent): Pt {
    const r = this.wrap.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private norm(p: Pt): number[] {
    const r = this.wrap.getBoundingClientRect();
    return [+(p.x / Math.max(1, r.width)).toFixed(4), +(p.y / Math.max(1, r.height)).toFixed(4)];
  }
  private pts(ring: number[][]): string { return ring.map((q) => q[0] + "," + q[1]).join(" "); }
  private screenPts(pts: Pt[]): string { return this.pts(pts.map((p) => this.norm(p))); }
  private centroid(ring: number[][]): number[] {
    let sx = 0, sy = 0; const n = ring.length > 1 ? ring.length - 1 : ring.length;
    for (let i = 0; i < n; i++) { sx += ring[i][0]; sy += ring[i][1]; }
    return [sx / n, sy / n];
  }

  /* ───────────────────────── dibujar ───────────────────────── */

  private hookDraw() {
    const W = this.wrap;
    W.addEventListener("pointerdown", (e: PointerEvent) => {
      if (!this.mode || e.button > 0) return;
      e.preventDefault(); e.stopPropagation();
      if (this.mode == "mano") {
        if (this.strokeId !== null) return;
        this.strokeId = e.pointerId;
        try { W.setPointerCapture(e.pointerId); } catch (x) {}
        this.stroke = [this.local(e)];
        this.drawLive();
      } else {
        this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() };
      }
    });
    W.addEventListener("pointermove", (e: PointerEvent) => {
      if (!this.mode) return;
      if (this.mode == "mano" && e.pointerId === this.strokeId) {
        e.preventDefault();
        const p = this.local(e), u = this.stroke[this.stroke.length - 1];
        if (Math.hypot(p.x - u.x, p.y - u.y) >= 3) { this.stroke.push(p); this.drawLive(); }
      } else if (this.mode == "poli") {
        if (this.tap && e.pointerId === this.tap.id && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) > 10) this.tap = null;
        if (e.pointerType == "mouse" && !e.buttons && this.poly.length) { this.hover = this.local(e); this.drawLive(); }
      }
    });
    const up = (e: PointerEvent) => {
      if (this.mode == "mano" && e.pointerId === this.strokeId) {
        this.strokeId = null;
        const pts = this.stroke; this.stroke = [];
        if (e.type == "pointercancel" || pts.length < 4) { this.drawLive(); return; }   /* un toque no es un área */
        let s = simplify(pts, 2);
        if (s.length < 3) s = pts;
        this.finishArea(s);
      } else if (this.mode == "poli") {
        const t = this.tap; this.tap = null;
        if (e.type != "pointerup" || !t || e.pointerId !== t.id) return;
        if (Date.now() - t.t > 500 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) return;
        this.vertex(this.local(e));
      }
    };
    W.addEventListener("pointerup", up);
    W.addEventListener("pointercancel", up);
    this.polibar.addEventListener("click", (e) => {
      const a = (e.target as HTMLElement).getAttribute && (e.target as HTMLElement).getAttribute("data-p");
      if (a == "deshacer") this.undoVertex(); else if (a == "cerrar") this.closePoly(); else if (a == "cancelar") { this.poly = []; this.drawLive(); }
      else if (a == "salir") { this.stopDrawing(); this.release(); this.render(); }
    });
  }

  private vertex(p: Pt) {
    const n = this.poly.length;
    if (n) {
      const f = this.poly[0], u = this.poly[n - 1];
      if (n >= 3 && Math.hypot(p.x - f.x, p.y - f.y) < 18) { this.closePoly(); return; }   /* tocó el primero */
      if (Math.hypot(p.x - u.x, p.y - u.y) < 8) { if (n >= 3) this.closePoly(); return; }    /* doble toque */
    }
    this.poly.push(p); this.hover = null; this.drawLive();
  }
  private undoVertex() { this.poly.pop(); this.drawLive(); }
  private closePoly() {
    if (this.poly.length < 3) return;
    const pts = this.poly; this.poly = [];
    this.finishArea(pts);
  }

  private drawLive() {
    const g = this.gDraw; g.textContent = "";
    const line = (pts: Pt[], cls: string, closed: boolean) => {
      if (pts.length < 2) return;
      const el = document.createElementNS(NS, closed ? "polygon" : "polyline");
      el.setAttribute("points", this.screenPts(pts)); el.setAttribute("class", cls);
      g.appendChild(el);
    };
    if (this.mode == "mano") line(this.stroke, "moNotesLive", false);
    if (this.mode == "poli") {
      line(this.poly, "moNotesLive", false);
      if (this.hover && this.poly.length) line([this.poly[this.poly.length - 1], this.hover], "moNotesElastic", false);
      this.poly.forEach((p, i) => {
        const c = document.createElementNS(NS, "ellipse");
        const r = this.wrap.getBoundingClientRect(), k = i == 0 ? 9 : 6;
        const q = this.norm(p);
        c.setAttribute("cx", "" + q[0]); c.setAttribute("cy", "" + q[1]);
        c.setAttribute("rx", "" + k / Math.max(1, r.width)); c.setAttribute("ry", "" + k / Math.max(1, r.height));
        c.setAttribute("class", "moNotesVertex" + (i == 0 ? " first" : ""));
        g.appendChild(c);
      });
    }
    if (this.draft && this.draft.area) {
      const el = document.createElementNS(NS, "polygon");
      el.setAttribute("points", this.pts(this.draft.area.coordinates[0])); el.setAttribute("class", "moNotesArea draft");
      g.appendChild(el);
    }
    this.renderPolibar();
  }

  /** el área quedó cerrada: foto del momento y formulario de la nota */
  private finishArea(pts: Pt[]) {
    const ring = pts.map((p) => this.norm(p).map((v) => Math.min(1, Math.max(0, v))));
    ring.push(ring[0].slice());
    this.mode = ""; this.stroke = []; this.poly = []; this.hover = null;
    this.openDraft({ type: "Polygon", coordinates: [ring] });
  }

  private openDraft(area: any) {
    let estado = null, captura = "";
    if (this.usesEstado()) { try { estado = this.snapshot(); } catch (e) { estado = null; } }
    if (this.cfg.captura) captura = this.grab();
    this.draft = { area, estado, captura, text: "", err: "", busy: false };
    this.open = true;
    this.render();
    setTimeout(() => { const t = this.panel.querySelector(".moNotesDraft textarea") as HTMLTextAreaElement; if (t) t.focus(); }, 30);
  }

  private discardDraft() { if (this.draft) { this.draft = null; this.release(); } this.gDraw.textContent = ""; }

  /** un cuadro chico del lienzo (JPEG, 640 px de ancho como máximo) */
  private grab(): string {
    try {
      const cv = this.canvas(); if (!cv || !cv.width) return "";
      const k = Math.min(1, 640 / cv.width);
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(cv.width * k)); c.height = Math.max(1, Math.round(cv.height * k));
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(cv, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.72);
    } catch (e) { return ""; }
  }

  private key(e: KeyboardEvent) {
    const t: any = e.target; if (t && (t.tagName == "INPUT" || t.tagName == "TEXTAREA")) {
      if (e.key == "Escape" && this.draft) { this.discardDraft(); this.render(); }
      return;
    }
    if (!this.mode) return;
    if (e.key == "Escape") { if (this.poly.length) { this.poly = []; this.drawLive(); } else { this.stopDrawing(); this.release(); this.render(); } }
    else if (this.mode == "poli" && e.key == "Enter") { e.preventDefault(); this.closePoly(); }
    else if (this.mode == "poli" && e.key == "Backspace") { e.preventDefault(); this.undoVertex(); }
  }

  /* ───────────────────────── pintar ───────────────────────── */

  render() {
    this.place();
    const vis = this.visible();
    this.wrap.classList.toggle("drawing", !!this.mode);
    this.wrap.classList.toggle("listening", this.open && !this.mode);
    this.gAreas.textContent = ""; this.badges.textContent = "";
    if (vis && this.usesArea()) {
      this.roots().forEach((n, k) => {
        if (!n.area || (n.resolved && !this.showResolved && n.id !== this.selected)) return;
        const ring = n.area.coordinates[0];
        const el = document.createElementNS(NS, "polygon");
        el.setAttribute("points", this.pts(ring));
        el.setAttribute("class", "moNotesArea" + (n.resolved ? " resolved" : "") + (n.id === this.selected ? " sel" : ""));
        el.addEventListener("click", () => this.select(n.id));
        this.gAreas.appendChild(el);
        const c = this.centroid(ring), b = document.createElement("button");
        b.type = "button"; b.className = "moNotesBadge" + (n.resolved ? " resolved" : "") + (n.id === this.selected ? " sel" : "");
        b.textContent = "" + (k + 1); b.title = n.body.slice(0, 120);
        b.style.left = (c[0] * 100) + "%"; b.style.top = (c[1] * 100) + "%";
        b.addEventListener("click", (e) => { e.stopPropagation(); this.open = true; this.select(n.id); });
        this.badges.appendChild(b);
      });
    }
    this.drawLive();
    this.renderPanel(vis);
    this.changed();
  }

  select(id: number) {
    this.selected = this.selected === id ? null : id;
    if (this.selected !== null) { const n = this.notes.find((x) => x.id === id); if (n && n.resolved) this.showResolved = true; }
    this.render();
    if (this.selected !== null) setTimeout(() => {
      const it = this.panel.querySelector('[data-id="' + id + '"]') as HTMLElement; if (it && it.scrollIntoView) it.scrollIntoView({ block: "nearest" });
    }, 20);
  }

  private renderPolibar() {
    const B = this.polibar;
    const on = this.mode == "poli" || this.mode == "mano";
    B.hidden = !on;
    if (!on) return;
    const n = this.poly.length;
    const txt = this.mode == "mano" ? "Rodeá con el dedo (o el mouse) lo que querés anotar"
      : !n ? "Tocá para poner el primer punto" : n < 3 ? n + (n == 1 ? " punto" : " puntos") + " — seguí tocando"
      : n + " puntos — tocá el primero o ✓ para cerrar";
    B.innerHTML = "";
    const s = document.createElement("span"); s.className = "moNotesPolitxt"; s.textContent = txt + (this.paused ? " · ⏸ pausado" : "");
    B.appendChild(s);
    const btn = (p: string, g: string, title: string, dis: boolean) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("data-p", p); b.textContent = g; b.title = title; b.disabled = dis;
      B.appendChild(b);
    };
    if (this.mode == "poli") {
      btn("deshacer", "↶", "Quitar el último punto (Backspace)", !n);
      btn("cerrar", "✓ Cerrar", "Cerrar el polígono (Enter)", n < 3);
      btn("cancelar", "✕", "Borrar los puntos (Esc)", !n);
    }
    btn("salir", "Listo", "Dejar de anotar", false);
  }

  private el(tag: string, cls?: string, txt?: string): HTMLElement {
    const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e;
  }
  private button(txt: string, fn: () => void, cls: string = "", title: string = ""): HTMLButtonElement {
    const b = this.el("button", cls, txt) as HTMLButtonElement; b.type = "button"; if (title) b.title = title;
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
    return b;
  }
  private when(utc: string): string {
    if (!utc) return "";
    const d = new Date(utc.replace(" ", "T") + "Z");
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }

  private renderPanel(vis: boolean) {
    const P = this.panel;
    P.hidden = !(vis && this.open);
    if (P.hidden) return;
    const keepScroll = P.scrollTop;
    P.textContent = "";
    const head = this.el("div", "moNotesHead");
    head.appendChild(this.el("b", "", "Notas"));
    head.appendChild(this.el("span", "moNotesCount", this.openCount() ? this.openCount() + " abiertas" : "ninguna abierta"));
    if (this.usesArea()) {
      head.appendChild(this.button("✎ mano", () => this.start("mano"), this.mode == "mano" ? "on" : "", "Dibujar un área a mano alzada"));
      head.appendChild(this.button("⬠ polígono", () => this.start("poli"), this.mode == "poli" ? "on" : "", "Marcar un área punto por punto"));
    } else {
      head.appendChild(this.button("＋ nota", () => this.start(""), "", "Nota atada a este momento"));
    }
    head.appendChild(this.button("✕", () => this.close(), "moNotesX", "Cerrar las notas"));
    P.appendChild(head);
    if (this.error) P.appendChild(this.el("p", "moNotesErr", "No se pudieron cargar las notas (" + this.error + ")."));
    if (this.mode) { P.appendChild(this.polibar); return; }   /* dibujando: cabecera + barra del trazo, el lienzo queda libre */

    if (this.draft) {
      const D = this.draft, f = this.el("div", "moNotesDraft");
      f.appendChild(this.el("div", "moNotesSub", D.area ? "Nota para el área marcada" : "Nota para este momento"));
      const ta = this.el("textarea") as HTMLTextAreaElement;
      ta.rows = 3; ta.placeholder = "¿Qué ves acá? ¿Qué cambiarías?"; ta.value = D.text; ta.name = "nota";
      ta.addEventListener("input", () => { D.text = ta.value; });
      ta.addEventListener("keydown", (e) => { if (e.key == "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.saveDraft(); } });
      f.appendChild(ta);
      const row = this.el("div", "moNotesRow");
      const ok = this.button(D.busy ? "Guardando…" : "Guardar nota", () => this.saveDraft(), "prim");
      ok.disabled = D.busy;
      row.appendChild(ok);
      row.appendChild(this.button("Cancelar", () => { this.discardDraft(); this.render(); }));
      f.appendChild(row);
      if (D.err) f.appendChild(this.el("p", "moNotesErr", D.err));
      P.appendChild(f);
    }

    const roots = this.roots();
    const shown = roots.filter((n) => this.showResolved || !n.resolved || n.id === this.selected);
    if (!roots.length && !this.draft) P.appendChild(this.el("p", "moNotesHelp",
      this.usesArea() ? "Todavía no hay notas. Rodeá con el dedo lo que querés señalar y escribí la nota." : "Todavía no hay notas."));
    shown.forEach((n) => P.appendChild(this.item(n, roots.indexOf(n) + 1)));
    const nres = roots.filter((n) => n.resolved).length;
    if (nres) {
      const l = this.el("label", "moNotesRes"), cb = this.el("input") as HTMLInputElement;
      cb.type = "checkbox"; cb.checked = this.showResolved;
      cb.addEventListener("change", () => { this.showResolved = cb.checked; this.render(); });
      l.appendChild(cb); l.appendChild(document.createTextNode(" ver resueltas (" + nres + ")"));
      P.appendChild(l);
    }
    P.scrollTop = keepScroll;
  }

  private item(n: moNote, num: number): HTMLElement {
    const d = this.el("div", "moNotesItem" + (n.resolved ? " resolved" : "") + (n.id === this.selected ? " sel" : ""));
    d.setAttribute("data-id", "" + n.id);
    const top = this.el("div", "moNotesTop");
    const badge = this.el("span", "moNotesNum", "" + num);
    top.appendChild(badge);
    top.addEventListener("click", () => this.select(n.id));
    top.appendChild(this.el("span", "moNotesMeta", n.author + " · " + this.when(n.date) + (n.edited ? " · editada" : "") + (n.resolved ? " · resuelta ✓" : "")));
    d.appendChild(top);
    d.appendChild(this.body(n));
    if (n.captura && n.id === this.selected) {
      const img = this.el("img", "moNotesShot") as HTMLImageElement;
      img.src = this.url + "/" + n.id + "/captura.jpg"; img.alt = "El lienzo cuando se anotó"; img.loading = "lazy";
      d.appendChild(img);
    }
    const row = this.el("div", "moNotesRow");
    if (n.estado && this.usesEstado()) row.appendChild(this.button("↺ ver como estaba", () => {
      let m = ""; try { m = this.restore(n.estado); } catch (e) { m = "no se pudo"; }
      this.msg[n.id] = m || "listo: preset y valores como al anotar (↶ deshace)"; this.selected = n.id; this.render();
    }, "", "Vuelve el preset y los valores de cada capa a como estaban al anotar (no guarda nada; ↶ lo deshace)"));
    row.appendChild(this.button("Responder", () => { this.replyTo = n.id; this.replyText = ""; this.selected = n.id; this.render();
      setTimeout(() => { const t = this.panel.querySelector(".moNotesReply textarea") as HTMLTextAreaElement; if (t) t.focus(); }, 30); }));
    row.appendChild(this.button(n.resolved ? "Reabrir" : "Resolver ✓", () => this.act({ op: "resolve", id: n.id, resolved: !n.resolved }, n.id)));
    if (n.mine) row.appendChild(this.button("Editar", () => { this.editing = n.id; this.editText = n.body; this.render(); }));
    if (n.mine) row.appendChild(this.button("Borrar", () => {
      if (window.confirm("¿Borrar esta nota" + (this.children(n.id).length ? " y sus respuestas" : "") + "?")) this.act({ op: "unlink", id: n.id }, n.id);
    }));
    d.appendChild(row);
    if (this.msg[n.id]) d.appendChild(this.el("p", "moNotesMsg", this.msg[n.id]));
    const kids = this.children(n.id);
    if (kids.length) {
      const c = this.el("div", "moNotesKids");
      kids.forEach((h) => {
        const r = this.el("div", "moNotesKid");
        r.appendChild(this.el("span", "moNotesMeta", h.author + " · " + this.when(h.date) + (h.edited ? " · editada" : "")));
        r.appendChild(this.body(h));
        if (h.mine && this.editing !== h.id) {
          const rr = this.el("div", "moNotesRow");
          rr.appendChild(this.button("Editar", () => { this.editing = h.id; this.editText = h.body; this.render(); }));
          rr.appendChild(this.button("Borrar", () => { if (window.confirm("¿Borrar esta respuesta?")) this.act({ op: "unlink", id: h.id }, n.id); }));
          r.appendChild(rr);
        }
        if (this.msg[h.id]) r.appendChild(this.el("p", "moNotesMsg", this.msg[h.id]));
        c.appendChild(r);
      });
      d.appendChild(c);
    }
    if (this.replyTo === n.id) {
      const f = this.el("div", "moNotesReply");
      const ta = this.el("textarea") as HTMLTextAreaElement; ta.rows = 2; ta.placeholder = "Tu respuesta…"; ta.value = this.replyText; ta.name = "respuesta";
      ta.addEventListener("input", () => { this.replyText = ta.value; });
      f.appendChild(ta);
      const rr = this.el("div", "moNotesRow");
      rr.appendChild(this.button("Responder", () => {
        const t = this.replyText.trim(); if (!t) { ta.focus(); return; }
        this.act({ op: "reply", id: n.id, body: t }, n.id, () => { this.replyTo = null; this.replyText = ""; });
      }, "prim"));
      rr.appendChild(this.button("Cancelar", () => { this.replyTo = null; this.render(); }));
      f.appendChild(rr);
      d.appendChild(f);
    }
    return d;
  }

  private body(n: moNote): HTMLElement {
    if (this.editing !== n.id) return this.el("p", "moNotesBody", n.body);
    const f = this.el("div", "moNotesEdit");
    const ta = this.el("textarea") as HTMLTextAreaElement; ta.rows = 3; ta.value = this.editText; ta.name = "editar";
    ta.addEventListener("input", () => { this.editText = ta.value; });
    f.appendChild(ta);
    const rr = this.el("div", "moNotesRow");
    rr.appendChild(this.button("Guardar", () => {
      const t = this.editText.trim(); if (!t) { ta.focus(); return; }
      this.act({ op: "edit", id: n.id, body: t }, n.id, () => { this.editing = null; });
    }, "prim"));
    rr.appendChild(this.button("Cancelar", () => { this.editing = null; this.render(); }));
    f.appendChild(rr);
    setTimeout(() => ta.focus(), 30);
    return f;
  }

  private children(id: number): moNote[] { return this.notes.filter((h) => h.parent_id === id); }

  /** una operación sobre el hilo; si falla, el texto escrito queda donde estaba y el error dice qué pasó */
  private act(params: any, msgId: number, ok?: () => void) {
    this.msg[msgId] = "…"; this.render();
    this.rpc(params).then((r) => {
      delete this.msg[msgId];
      if (params.op == "unlink") {
        this.notes = this.notes.filter((x) => x.id !== r.id && x.parent_id !== r.id);
        if (this.selected === r.id) this.selected = null;
      } else if (r.note) {
        const i = this.notes.findIndex((x) => x.id === r.note.id);
        if (i >= 0) this.notes[i] = r.note; else this.notes.push(r.note);
      }
      if (ok) ok();
      this.render();
    }, (e) => { this.msg[msgId] = "No se pudo: " + e.message; this.render(); });
  }

  private saveDraft() {
    const D = this.draft; if (!D || D.busy) return;
    const t = (D.text || "").trim();
    if (!t) { D.err = "Escribí la nota antes de guardar."; this.render(); return; }
    D.busy = true; D.err = ""; this.render();
    const params: any = { op: "create", body: t };
    if (D.area) params.area = D.area;
    if (D.estado) params.estado = D.estado;
    if (D.captura) params.captura = D.captura;
    this.rpc(params).then((r) => {
      this.notes.push(r.note);
      this.draft = null; this.release();
      this.selected = r.note.id;
      this.render();
    }, (e) => { D.busy = false; D.err = "No se guardó (" + e.message + "). El texto sigue acá."; this.render(); });
  }

  /* ───────────────────────── estilos ───────────────────────── */

  private static cssDone = false;
  private static css() {
    if (moNotes.cssDone) return; moNotes.cssDone = true;
    const st = document.createElement("style");
    st.textContent = `
.moNotes{position:fixed;z-index:2147482000;pointer-events:none;touch-action:auto}
.moNotes svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.moNotes.drawing{pointer-events:auto;touch-action:none;cursor:crosshair}
.moNotes.listening .moNotesArea{pointer-events:visiblePainted;cursor:pointer}
.moNotesArea{fill:rgba(94,242,255,.10);stroke:#5ef2ff;stroke-width:2px;vector-effect:non-scaling-stroke;stroke-dasharray:6 4;pointer-events:none}
.moNotesArea.sel{fill:rgba(255,94,216,.16);stroke:#ff5ed8;stroke-width:3px;stroke-dasharray:none}
.moNotesArea.resolved{stroke:#9aa;fill:rgba(160,170,170,.06)}
.moNotesArea.draft{fill:rgba(255,138,0,.14);stroke:#ff8a00;stroke-dasharray:none}
.moNotesLive{fill:none;stroke:#ff8a00;stroke-width:3px;vector-effect:non-scaling-stroke;stroke-linejoin:round;stroke-linecap:round}
.moNotesElastic{fill:none;stroke:#ff8a00;stroke-width:1.5px;vector-effect:non-scaling-stroke;stroke-dasharray:4 4}
.moNotesVertex{fill:#06070f;stroke:#ff8a00;stroke-width:2px;vector-effect:non-scaling-stroke}
.moNotesVertex.first{fill:#ff8a00}
.moNotesBadges{position:absolute;inset:0;pointer-events:none}
.moNotesBadge{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;width:28px;height:28px;border-radius:50%;padding:0;
 border:2px solid #5ef2ff;background:rgba(6,7,15,.85);color:#e9fbff;font:700 13px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 0 8px rgba(94,242,255,.6)}
.moNotesBadge.sel{border-color:#ff5ed8;box-shadow:0 0 10px #ff5ed8}
.moNotesBadge.resolved{border-color:#9aa;color:#bcc;box-shadow:none}
.moNotes.drawing .moNotesBadge{pointer-events:none;opacity:.5}
.moNotesPanel{position:fixed;z-index:2147483002;left:50%;top:10px;transform:translateX(-50%);width:min(360px,calc(100vw - 20px));
 max-height:min(60vh,calc(100vh - 140px));overflow:auto;padding:10px 12px;border-radius:14px;color:#e9fbff;
 background:rgba(6,7,15,.92);box-shadow:0 0 0 1.5px rgba(94,242,255,.55),0 0 18px rgba(94,242,255,.25);
 font:400 14px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;backdrop-filter:blur(4px)}
.moNotesPanel button{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid rgba(94,242,255,.6);background:rgba(6,7,15,.8);
 color:#e9fbff;font:600 13px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.moNotesPanel button.on,.moNotesPanel button.prim{background:#5ef2ff;color:#06070f}
.moNotesPanel button[disabled]{opacity:.5}
.moNotesPanel textarea{width:100%;box-sizing:border-box;margin:6px 0;border-radius:10px;border:1px solid rgba(94,242,255,.6);
 background:rgba(255,255,255,.06);color:#fff;font:400 15px/1.35 system-ui,sans-serif;padding:6px 8px;resize:vertical}
.moNotesHead{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px}
.moNotesHead .moNotesCount{opacity:.75;font-size:12px;margin-right:auto}
.moNotesX{min-width:32px}
.moNotesSub{font-size:12px;opacity:.8}
.moNotesDraft{border:1px solid #ff8a00;border-radius:10px;padding:6px 8px;margin:6px 0}
.moNotesRow{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.moNotesItem{border-top:1px solid rgba(94,242,255,.25);padding:8px 0}
.moNotesItem.sel{background:rgba(255,94,216,.07);margin:0 -6px;padding:8px 6px;border-radius:8px}
.moNotesItem.resolved .moNotesBody{opacity:.6}
.moNotesTop{display:flex;align-items:center;gap:8px;cursor:pointer}
.moNotesNum{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;border:1.5px solid #5ef2ff;font-weight:700;font-size:12px}
.moNotesItem.sel .moNotesNum{border-color:#ff5ed8}
.moNotesMeta{font-size:12px;opacity:.7}
.moNotesBody{margin:4px 0;white-space:pre-wrap;word-wrap:break-word}
.moNotesShot{display:block;max-width:100%;max-height:28vh;object-fit:contain;margin:4px 0;border-radius:6px}
.moNotesKids{margin:6px 0 0 14px;border-left:2px solid rgba(94,242,255,.35);padding-left:8px}
.moNotesKid{margin-top:6px}
.moNotesErr{color:#ffb3a0;font-size:13px;margin:4px 0}
.moNotesMsg{font-size:12px;opacity:.85;margin:4px 0}
.moNotesHelp{opacity:.8;font-size:13px}
.moNotesRes{display:block;margin-top:8px;font-size:12px;opacity:.85}
@media (max-width:600px){.moNotesPanel{max-height:44vh}.moNotesShot{max-height:20vh}}
.moNotesPolibar{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:6px 8px;border-radius:12px;color:#e9fbff;
 box-shadow:0 0 0 1.5px #ff8a00;font:500 13px/1.2 system-ui,sans-serif}
.moNotesPolitxt{flex:1 1 100%}
.moNotesPolibar button{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid #ff8a00;background:rgba(6,7,15,.8);color:#fff;font:600 13px/1 system-ui,sans-serif}
.moNotesPolibar button[disabled]{opacity:.4}
`;
    document.head.appendChild(st);
  }
}
