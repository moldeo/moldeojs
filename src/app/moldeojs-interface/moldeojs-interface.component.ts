import { Teclas } from "../mo-teclas";
import { BrowserModule } from '@angular/platform-browser';
import { moCacheBust } from "../mo-cache-bust";
import {
  Component,
  OnInit,
  ViewChild,
  ElementRef,
  Renderer2,
  ComponentFactoryResolver,
  Injector,
  ApplicationRef,
  Type,
  Input,
  SimpleChange, SimpleChanges
} from '@angular/core';
import { HttpClientModule } from '@angular/common/http';
import { HtmlContainer } from './htmlcontainer';
import { MoConfigService } from './services/mo-config.service';
import { MoControlService } from './services/mo-control.service';
import { MoDefaultComponent } from './mo-objects/mo-default/mo-default.component';
import { MoErase } from './mo-objects/mo-erase.component';
import { MoIcon } from './mo-objects/mo-icon.component';

import { moConsole } from '../mo-console';
import { moTouchEdit } from '../mo-touch-edit';
import { moPresetWheel } from '../mo-preset-wheel';
import { moObjectsSphere, moParamsSphere, moTimeSphere } from '../mo-spheres';
import { moHistory } from '../mo-history';
import { moNotes } from '../mo-notes';
import { moDraft, DraftRecord } from '../mo-draft';
import { moGetTicks } from '../mo-timer';
import { moProjectStates } from '../mo-project-states';
import { moSetObjectScope } from '../mo-math-manager';
import { moChannel } from '../mo-channel';
import { moMobDefinition } from '../mo-moldeo-object';
import { PluginsDefinitionsMap, PluginsDefinitions, PluginsDefinitionsMapType,
  PluginsDefinitionsMapTypeArray, PluginsDefinitionsMapTypes,
   moPluginDefinition, moPluginExtension } from '../mo-plugin';
import { moMoldeoObjectType, moMoldeoObjectTypeToText } from '../mo-moldeo-object-type.enum';

//import { moConsoleState } from '../mo-console-state';
import { moFile } from '../mo-file-manager';
import { moDisplay } from '../mo-render-manager';
import { ConsoleService } from "../console.service";
import { MoldeojsViewComponent } from '../moldeojs-view/moldeojs-view.component';
import { MoControl } from './mo-control/mo-control.component';


@Component({
  selector: 'moldeojs-interface',
  templateUrl: './moldeojs-interface.component.html',
  styleUrls: ['./moldeojs-interface.component.css']
})
export class MoldeojsInterfaceComponent implements OnInit {
  /////////////////////////////////////////////
  public title = 'MoldeoJS Interface';
  public preeffects:any;
  public effects:any;
  public m_Console : moConsole;
  public PreEffects : any;
  public Effects : any;
  public PostEffects : any;
  public IODevices : any;
  public Resources : any;
  public PluginsDefinitionsMap : any;
  public PluginsDefinitions : any;
  public PluginsDefinitionsMapType : any;
  public PluginsDefinitionsMapTypes : any;
  public PluginsDefinitionsMapTypeArray : any;
  public moMoldeoObjectTypeToText : any;

  @Input() mol: string;
  @Input() moldeojsview: MoldeojsViewComponent;
  /////////////////////////////////////////////
  /*- moWheel definitions -*/
  @ViewChild('moWheel') moWheel: ElementRef;
  public moWheelDisplay:boolean = false;
  public moToolDisplay:boolean = false;
  /////////////////////////////////////////////
  /*- moConfig definitions, for save Components -*/
  @ViewChild('moConfig') moConfig: ElementRef;
  public moEditDisplay:boolean = false;
  /** FCA 18-nov: el grafo de cajas (.cfg) es PARÁMETRO, oculto por defecto; Edit = sólo tocar/mover. Se ve con ?grafo=1 o la tecla G en modo edición */
  /** PX (FCA 18-nov): si el proyecto trae un MOB `escena`, sus params (parallax, respira) se editan en vivo desde la barra */
  public escenaFx: any = null;
  public escenaVals: any = { parallax: 1, respira: 1, ritmo: 1 };
  /** sólo los params que el MOB escena realmente trae (L03/L04 no tienen ritmo) */
  public escenaKeys(): string[] {
    const P = this.escenaFx && this.escenaFx.GetConfig().m_ParamsByName;
    return P ? Object.keys(this.escenaVals).filter(n => !!P[n]) : [];
  }
  public readEscena(): void {
    if (!this.escenaFx) return;
    for (const n of Object.keys(this.escenaVals)) { try { const v = Number(this.escenaFx.GetConfig().Eval(n)); if (!isNaN(v)) this.escenaVals[n] = v; } catch (x) {} }
    setTimeout(() => { try { this.appRef.tick(); } catch (x) {} });   /* el atajo Ctrl+Z llega por fuera de la zona de Angular */
  }
  public setEscena(n: string, v: any, start: boolean = false): void {
    if (!this.escenaFx || !this.touchEdit) return;
    const x = Number(v); if (isNaN(x)) return;
    if (start && this.history) this.history.record(this.escenaFx, "escena " + n);
    this.touchEdit.setNumber(this.escenaFx, n, x, 0);
    this.escenaVals[n] = x;
  }
  public graphView: boolean = (() => { try { return new URLSearchParams(window.location.search).get("grafo") == "1"; } catch (x) { return false; } })();
  public touchEdit: moTouchEdit = null;
  public presetWheel: moPresetWheel = null;
  public objectsSphere: moObjectsSphere = null;
  public paramsSphere: moParamsSphere = null;
  public timeSphere: moTimeSphere = null;
  public projectStates: moProjectStates = null;
  public channel: moChannel = null;
  /** #918 H1 — deshacer / rehacer */
  public history: moHistory = new moHistory();
  public undoLabel: string = "";
  private undoTimer: any = null;
  private showUndo(t: string): void {
    this.undoLabel = t; clearTimeout(this.undoTimer);
    this.undoTimer = setTimeout(() => { this.undoLabel = ""; this.tickSoon(); }, 2000);
    this.tickSoon();
  }
  /** los toques de las esferas y los atajos llegan a veces por fuera de la zona de Angular */
  private tickSoon(): void { setTimeout(() => { try { this.appRef.tick(); } catch (x) {} }); }

  /* ───── UI-R (FCA 18-nov) — sin menú de arriba ─────
   * - barra flotante abajo al centro (.moBar): ↶ · ↷ · EDIT (lo que se usa todo el tiempo)
   * - todo lo demás del viejo header vive en la RUEDA DEL PROYECTO (moPresetWheel, cara «proyecto», mini ◈):
   *     ✎ nombre · ◐ escena · 💾 guardar · ⟲ versiones · ☉ persona · ⌘ control · ⊞ auto · ☰ log · ? ayudas
   *   y lo que necesita texto/deslizador/lista se abre en la FICHA (.moProyecto), encima de la rueda, con secciones
   *   (fichaSec): "" (sólo el nombre) · escena · persona · versiones. La ficha se ve mientras la rueda muestra «proyecto».
   * - el nombre se edita en la ficha: tocarlo ⇒ campo inline; Enter/salir = confirma, Esc = cancela.
   *   Cambia moFileName (lo que se muestra) y marca projectRenamed ⇒ Guardar manda además `name` al Lab
   *   (contrato: POST {files, name}); si el endpoint todavía no acepta `name`, se reintenta sin él y se avisa.
   */
  public proyectoView: boolean = false;
  public fichaSec: string = "";
  public renaming: boolean = false;
  public renameDraft: string = "";
  public projectRenamed: boolean = false;
  @ViewChild('renameInput') renameInput: ElementRef;
  public startRename(): void {
    this.renameDraft = "" + this.moFileName; this.renaming = true; this.tickSoon();
    setTimeout(() => { try { const el = this.renameInput && this.renameInput.nativeElement; if (el) { el.focus(); el.select(); } } catch (x) {} }, 30);
  }
  public confirmRename(): void {
    if (!this.renaming) return;
    this.renaming = false;
    const v = ("" + (this.renameDraft || "")).trim();
    if (v && v != this.moFileName) {
      this.moFileName = v; this.projectRenamed = true;
      try { document.title = v; } catch (x) {}
      if (this.touchEdit) this.touchEdit.log("rename", { name: v });
      if (this.presetWheel) this.presetWheel.flash("nombre · " + v);
    }
    this.tickSoon();
  }
  public cancelRename(): void { this.renaming = false; this.tickSoon(); }
  public toggleSec(sec: string): void {
    this.fichaSec = this.fichaSec == sec ? "" : sec;
    if (sec == "versiones" && this.fichaSec == "versiones") { this.versionsOpen = false; this.toggleVersions(); }
    if (sec == "escena") this.readEscena();
    this.tickSoon();
  }
  /** los ítems de la cara «proyecto» de la rueda (sólo los que este proyecto/visor tiene) */
  private projectItems(): { g: string, w: string, cls?: string, fn: () => void, title?: string }[] {
    const it: { g: string, w: string, cls?: string, fn: () => void, title?: string }[] = [];
    it.push({ g: "✎", w: "nombre", cls: this.renaming ? "on" : "", fn: () => this.startRename(), title: "Renombrar el proyecto (" + this.moFileName + ")" });
    if (this.escenaFx) it.push({ g: "◐", w: "escena", cls: this.fichaSec == "escena" ? "on" : "", fn: () => this.toggleSec("escena"),
      title: "Parámetros del proyecto (MOB escena: " + this.escenaKeys().join(", ") + ") — valen para todas las capas" });
    if (this.saveUrl) {
      it.push({ g: "💾", w: "guardar", cls: (this.saveState == "Guardando…" ? "hot" : "") + (this.draftDirty ? " go" : ""), fn: () => this.openGuardar(), title: "Guardar: en este preset, como preset nuevo, o volver a lo guardado" });
      it.push({ g: "⟲", w: "versiones", cls: this.fichaSec == "versiones" ? "on" : "", fn: () => this.toggleSec("versiones"), title: "Versiones guardadas del proyecto" });
    }
    if (this.personas.length) it.push({ g: "☉", w: "persona", cls: (this.fichaSec == "persona" ? "on" : "") + (this.personaId ? " go" : ""),
      fn: () => this.toggleSec("persona"), title: "La carta de una persona mueve el sol y la luna" });
    it.push({ g: "⌘", w: "control", cls: this.moControlDisplay ? "on" : "", fn: () => { this.showmoControlView(); this.tickSoon(); }, title: "Moldeojs Control View" });
    it.push({ g: "⊞", w: "auto layout", fn: () => this.autoLayout(), title: "Auto layout: ordena las cajas del grafo (se ve en Edit con la tecla G o ?grafo=1)" });
    const logOn = !!(this.touchEdit && this.touchEdit.logOn);
    it.push({ g: "☰", w: logOn ? "log ●" : "log", cls: logOn ? "rec" : "", fn: () => { if (this.touchEdit) this.touchEdit.toggleLog(); }, title: "Registrar los toques (para depurar)" });
    return it;
  }
  public doUndo(): void {
    if (this.channel) this.channel.send({ verb: "undo" });
    const w = this.history.undo();
    if (w) { this.showUndo("↶ " + w); if (this.touchEdit) this.touchEdit.log("undo", { what: w }); if (this.presetWheel) this.presetWheel.render(); if (this.paramsSphere) this.paramsSphere.render(); this.readEscena(); }
  }
  public doRedo(): void {
    if (this.channel) this.channel.send({ verb: "redo" });
    const w = this.history.redo();
    if (w) { this.showUndo("↷ " + w); if (this.touchEdit) this.touchEdit.log("redo", { what: w }); if (this.presetWheel) this.presetWheel.render(); if (this.paramsSphere) this.paramsSphere.render(); this.readEscena(); }
  }
  /** #918 L2 — ?save=<ruta del Lab> ⇒ botón Guardar: manda el XML de la consola y de cada .cfg */
  public saveUrl: string = (() => { try { const v = new URLSearchParams(window.location.search).get("save");
    return (v && v.charAt(0) == "/" && v.indexOf("//") < 0) ? v : ""; } catch (e) { return ""; } })();
  public saveState: string = "";
  /** L09 PASO 5 (FCA 8-dic) — ?notas=<ruta del Lab> ⇒ «✎ Anotar» (sólo llega al equipo del proyecto) */
  public notasUrl: string = (() => { try { const v = new URLSearchParams(window.location.search).get("notas");
    return (v && v.charAt(0) == "/" && v.indexOf("//") < 0) ? v : ""; } catch (e) { return ""; } })();
  public notes: moNotes = null;
  private initNotes(): void {
    const N = new moNotes(this.notasUrl);
    this.notes = N; (window as any).moNotes = N;
    N.canvas = () => { try { return this.m_Console.GetResourceManager().GetRenderMan().m_Renderer.domElement; } catch (e) { return document.querySelector("canvas"); } };
    N.snapshot = () => this.notesSnapshot();
    N.restore = (s: any) => this.notesRestore(s);
    /* pausa_al_anotar: mismo transporte que ⏸ del círculo de tiempo; sólo se reanuda si lo pausó la nota */
    N.pause = () => {
      const T: any = window; if ((T.moTransport || "play") != "play") return false;
      try { this.m_Console.ConsolePause(); } catch (e) { return false; }
      T.moTransport = "pause"; if (this.timeSphere) this.timeSphere.render(); return true;
    };
    N.resume = () => {
      const T: any = window; if (T.moTransport != "pause") return;
      try { this.m_Console.ConsolePlay(); } catch (e) {}
      T.moTransport = "play"; if (this.timeSphere) this.timeSphere.render();
    };
    N.onChange = () => this.tickSoon();
    N.setEdit(this.moEditDisplay);
    N.load();
  }
  /** la foto del momento: preset activo y valores NUMÉRICOS del VAL activo de cada capa (las expresiones no), seed y tiempo */
  private notesSnapshot(): any {
    const q = new URLSearchParams(window.location.search);
    const NUM = /^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;
    const capas: any[] = [];
    for (const fx of this.m_Console.m_EffectManager.m_AllEffects) {
      let cfg: any = null; try { cfg = fx.GetConfig(); } catch (e) {}
      if (!cfg || !cfg.m_Params) continue;
      const vals: any = {};
      for (const P of cfg.m_Params) {
        const v = P.m_Values && P.m_Values[Math.max(0, P.GetIndexValue())];
        if (!v || !v.m_List || !v.m_List.length) continue;
        const subs = v.m_List.map((vb: any) => { const t = ("" + vb.ToText()).trim(); return NUM.test(t) ? Number(t) : null; });
        if (subs.every((x: any) => x !== null && isFinite(x))) vals["" + P.GetName()] = subs;
      }
      const pre = cfg.m_PreConfigs && cfg.m_PreConfigs[cfg.m_PreconfActual];
      capas.push({ label: "" + fx.GetLabelName(), pre: cfg.m_PreconfActual, pre_name: pre ? "" + (pre.m_Name || "") : "", vals });
    }
    let seconds = 0; try { seconds = +(moGetTicks() / 1000).toFixed(2); } catch (e) {}
    return { seed: q.get("seed") || "", v: q.get("v") || "", seconds, capas };
  }
  /** «↺ ver como estaba»: preset y valores por el mismo camino que la esfera (va al Player, se deshace con ↶); no guarda */
  private notesRestore(s: any): string {
    if (!s || !Array.isArray(s.capas) || !this.touchEdit) return "esta nota no tiene foto del estado";
    const all = this.m_Console.m_EffectManager.m_AllEffects;
    const byLabel = (l: string) => all.find((e: any) => ("" + e.GetLabelName()) == l);
    const fxs = s.capas.map((c: any) => byLabel(c.label)).filter((f: any) => !!f);
    if (!fxs.length) return "las capas de esa nota ya no están en el proyecto";
    if (this.history) this.history.record(fxs, "↺ como estaba");
    let n = 0;
    for (const c of s.capas) {
      const fx = byLabel(c.label); if (!fx) continue;
      const cfg = fx.GetConfig();
      if (typeof c.pre == "number" && c.pre >= 0 && c.pre < cfg.GetPreConfCount() && c.pre != cfg.m_PreconfActual) {
        cfg.SetCurrentPreConf(c.pre, 0); n++;
        if (this.channel) this.channel.send({ verb: "preconfigset", label: "" + fx.GetLabelName(), i: c.pre, hard: true, mode: this.presetWheel ? this.presetWheel.mode : undefined });
      }
      for (const name of Object.keys(c.vals || {})) {
        const ix = cfg.GetParamIndex(name); if (ix < 0) continue;
        const P = cfg.GetParam(ix); if (!P) continue;
        const v = P.m_Values[Math.max(0, P.GetIndexValue())]; if (!v) continue;
        (c.vals[name] || []).forEach((x: number, si: number) => {
          const vb = v.m_List[si]; if (!vb || typeof x != "number") return;
          if (Number(("" + vb.ToText()).trim()) === x) return;
          this.touchEdit.setNumber(fx, name, x, si); n++;
        });
      }
    }
    if (this.presetWheel) this.presetWheel.render();
    if (this.paramsSphere) this.paramsSphere.render();
    this.readEscena();
    return n ? "listo: " + n + (n == 1 ? " cambio" : " cambios") + " para volver a como estaba (↶ deshace)" : "ya estaba así";
  }

  public saveProject(): Promise<boolean> {
    if (!this.saveUrl || !this.m_Console) return Promise.resolve(false);
    const files: any = {};
    const mol = new URLSearchParams(window.location.search).get("mol") || "";
    const molName = mol.split("/").pop();
    const cc: any = this.m_Console.m_Config;
    if (cc && cc.ToXML && molName) files[molName] = cc.ToXML();
    for (const fx of this.m_Console.m_EffectManager.m_AllEffects) {
      try {
        const cfg: any = fx.GetConfig();
        const name = "" + fx.GetMobDefinition().GetConfigName();
        if (cfg && cfg.ToXML && name) files[name + ".cfg"] = cfg.ToXML();
      } catch (e) {}
    }
    // B3c — la toma (REC) viaja con el proyecto
    const tj = this.timeSphere ? this.timeSphere.takeJSON() : null;
    if (tj) files[moTimeSphere.TAKE_FILE] = tj;
    this.saveState = "Guardando…"; this.tickSoon();
    const post = (params: any) => fetch(this.saveUrl, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
      body: JSON.stringify({ jsonrpc: "2.0", method: "call", params }) }).then((r) => r.json());
    /* UI-R: si se renombró, va también `name`; un Lab que todavía no lo acepta responde error ⇒ se guarda sin renombrar */
    const withName = this.projectRenamed ? Object.assign({ name: "" + this.moFileName }, { files }) : { files };
    let nameRejected = false;
    return post(withName)
      .then((j) => {
        if (this.projectRenamed && j && j.error) { nameRejected = true; return post({ files }); }
        return j;
      })
      .then((j) => {
        const ok = j && j.result && j.result.ok;
        const v = ok && j.result.version != null ? " v" + j.result.version : "";
        this.saveState = ok ? "Guardado ✓" + v + (nameRejected ? " (el Lab no renombra todavía)" : "")
          : ("No se guardó: " + ((j && j.result && j.result.error) || (j && j.error && j.error.message) || "error"));
        if (ok && !nameRejected) this.projectRenamed = false;
        if (ok && tj && this.timeSphere) this.timeSphere.markSaved();
        if (this.touchEdit) this.touchEdit.log("save", { ok: !!ok, n: Object.keys(files).length });
        if (this.presetWheel) { this.presetWheel.flash(ok ? "guardado ✓" + v : "no se guardó"); this.presetWheel.render(); }
        if (ok && this.draft) { this.draft.saved(); this.draftDirty = false; this.pendingDraft = null; }
        this.tickSoon();
        setTimeout(() => { this.saveState = ""; this.tickSoon(); }, 4000);
        return !!ok;
      })
      .catch((e) => { this.saveState = "No se guardó (sin conexión)"; this.tickSoon(); return false; });
  }

  /* ───── L09 PASO 4b (FCA 13-dic) — EDIT / PLAY / GUARDAR ─────
   * 1 Proyecto (lo guardado, lo que ve PLAY) · 2 Borrador (lo movido en EDIT, se guarda solo) · 3 Momento (PLAY, efímero).
   * - EDIT: cada cambio ⇒ borrador (navegador + server si el Lab pasa ?borrador=) e indicador «● modificado sin guardar».
   * - salir a PLAY ⇒ el borrador queda guardado y PLAY vuelve a mostrar lo guardado (nunca el borrador).
   * - entrar a EDIT con borrador ⇒ «Seguir con el borrador» / «Empezar de lo guardado» (lo tocado en PLAY se descarta).
   * - 💾 (y mantener apretado un preset en EDIT) ⇒ menú: en este preset (confirma) · como preset nuevo · volver a lo guardado.
   * Parámetros (los pasa el Lab, con default): confirmar=1 · borrador_dias=30 · borrador=<ruta> (sólo logueado que edita).
   */
  public draft: moDraft = null;
  public draftDirty: boolean = false;
  public pendingDraft: DraftRecord = null;
  public draftAsk: boolean = false;
  public guardarOpen: boolean = false;
  public guardarStep: string = "menu";          /* menu | confirm */
  public guardarFx: any = null;
  public guardarPre: number = -1;
  public newPresetName: string = "";
  public guardarMsg: string = "";
  /** punto 2 del 4b (14-dic): el preset que se LLAMÓ en esta sesión de EDIT, por capa. Sin llamar ninguno, el «preset activo» es sólo
   *  el que coincide con lo que se ve (moDraft.presetShown); si tampoco, el menú ofrece «Guardar en el proyecto» y el nombre «<capa> · fecha».
   *  (antes: m_PreconfActual, que la consola deja en 0 sin que nadie lo haya llamado ⇒ «Guardar en «<preset 0>»» / «<preset 0> · fecha») */
  private calledPre: { [label: string]: number } = {};
  private draftTimer: any = null;
  private qp(n: string): string { try { return new URLSearchParams(window.location.search).get(n) || ""; } catch (e) { return ""; } }
  public confirmPreset: boolean = (() => { try { return new URLSearchParams(window.location.search).get("confirmar") != "0"; } catch (e) { return true; } })();
  private allFx(): any[] { return this.m_Console ? this.m_Console.m_EffectManager.m_AllEffects.filter((f: any) => f && f.GetConfig && f.GetConfig() && f.GetConfig().m_Params) : []; }
  private refreshAll(): void { if (this.presetWheel) this.presetWheel.refreshLayers(); if (this.paramsSphere) this.paramsSphere.render(); this.readEscena(); this.tickSoon(); }

  private initDraft(): void {
    const mol = this.qp("mol"); if (!mol) return;
    const url = this.qp("borrador");
    const D = new moDraft(() => this.allFx(), mol.split("?")[0], this.qp("molv"), (url && url.charAt(0) == "/" && url.indexOf("//") < 0) ? url : "");
    const dias = Number(this.qp("borrador_dias")); if (dias > 0) D.days = dias;
    this.draft = D; (window as any).moDraft = D;
    D.setBase();
    D.load().then((r) => { this.pendingDraft = r; this.tickSoon(); });
    this.history.onChange = () => { clearTimeout(this.draftTimer); this.draftTimer = setTimeout(() => this.draftTick(), 350); };
    setInterval(() => this.draftTick(), 1000);
    window.addEventListener("pagehide", () => { if (this.moEditDisplay) { this.draftTick(); D.flush(); } });
  }
  /** en EDIT: ¿cambió algo? ⇒ indicador + borrador */
  private draftTick(): void {
    const D = this.draft; if (!D || !this.moEditDisplay || this.draftAsk) return;
    const ph = D.photo(), dirty = D.isDirty(ph);
    D.store(ph);
    if (dirty != this.draftDirty) { this.draftDirty = dirty; if (this.presetWheel) this.presetWheel.render(); this.tickSoon(); }
  }
  /** entrar / salir de EDIT */
  private draftOnEdit(entering: boolean): void {
    const D = this.draft; if (!D) return;
    if (entering) {
      D.restoreBase();                         /* lo tocado en PLAY (momento) no pasa a EDIT */
      this.calledPre = {};                     /* ni los presets llamados en PLAY */
      this.draftDirty = false;
      if (this.pendingDraft) this.draftAsk = true;
      this.refreshAll();
      return;
    }
    this.draftTick(); D.flush();
    this.draftAsk = false; this.guardarOpen = false;
    if (D.isDirty()) {
      this.pendingDraft = { key: D.key, molv: D.molv, ts: Date.now(), data: D.photo(), where: "navegador" };
      D.restoreBase();                         /* PLAY muestra lo guardado; el borrador queda */
    } else this.pendingDraft = null;
    this.draftDirty = false;
    this.refreshAll();
  }
  public draftOtherVersion(): boolean { return !!(this.pendingDraft && this.draft && this.pendingDraft.molv !== this.draft.molv); }
  public draftWhen(): string { try { return this.pendingDraft ? new Date(this.pendingDraft.ts).toLocaleString() : ""; } catch (e) { return ""; } }
  public draftContinue(): void {
    const D = this.draft, r = this.pendingDraft; this.draftAsk = false;
    if (D && r) {
      if (this.history) this.history.record(this.allFx(), "seguir con el borrador"); D.apply(r.data);
      for (const L of (r.data && r.data.capas) || []) { const B = D.baseLayer(L.label); if (B && typeof L.pre == "number" && L.pre != B.pre) this.calledPre[L.label] = L.pre; }
    }
    this.draftDirty = !!(D && D.isDirty());
    if (this.presetWheel) this.presetWheel.flash("borrador");
    this.refreshAll();
  }
  public draftDiscard(): void {
    this.draftAsk = false; this.pendingDraft = null; this.calledPre = {};
    if (this.draft) { this.draft.restoreBase(); this.draft.clear(); }
    this.draftDirty = false;
    if (this.presetWheel) this.presetWheel.flash("lo guardado");
    this.refreshAll();
  }

  /** el menú 💾: a qué preset apunta (la capa en foco de la rueda; si no tiene presets, la primera capa cambiada que tenga) */
  public openGuardar(fx: any = null, i: number = -1): void {
    if (!this.saveUrl) return;
    if (!this.moEditDisplay) { this.showmoEditView(); if (this.presetWheel) this.presetWheel.flash("guardar es desde EDIT"); return; }
    if (this.draftAsk) return;
    /* la capa: la que mantuvo apretada; si no, la de la rueda si es la que cambió; si no, la primera que cambió
       (L09 no trae presets: el menú igual ofrece «preset nuevo» sobre la capa cambiada) */
    const hasPre = (x: any) => x && x.GetConfig && x.GetConfig().GetPreConfCount() > 0;
    let f = fx;
    if (!f) {
      const ch = this.draft ? this.draft.changedLabels() : [];
      const wl = this.presetWheel && this.presetWheel.layer() && !this.presetWheel.layer().isProject ? this.presetWheel.layer() : null;
      if (wl && (!ch.length || ch.indexOf("" + wl.GetLabelName()) >= 0)) f = wl;
      else f = this.allFx().find((x: any) => ch.indexOf("" + x.GetLabelName()) >= 0) || wl
        || (this.paramsSphere && (this.paramsSphere as any).focus) || this.allFx().find((x: any) => hasPre(x)) || null;
    }
    this.guardarFx = f || null;
    this.guardarPre = this.guardarFx ? (i >= 0 ? i : this.activePreset(this.guardarFx)) : -1;
    if (this.guardarFx && (this.guardarPre < 0 || !this.guardarFx.GetConfig().m_PreConfigs[this.guardarPre])) this.guardarPre = -1;
    const base = this.guardarPre >= 0 ? this.presetLabel(this.guardarPre) : (this.guardarFx ? "" + this.guardarFx.GetLabelName() : "preset");
    const m = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"], d = new Date();
    this.newPresetName = base + " · " + d.getDate() + "-" + m[d.getMonth()];
    this.guardarStep = "menu"; this.guardarMsg = ""; this.guardarOpen = true;
    this.draftTick(); this.tickSoon();
  }
  /** el preset activo de una capa: el llamado en esta sesión; si no, el que coincide con lo que se ve; si no, -1 (ninguno) */
  public activePreset(fx: any): number {
    const cfg = fx && fx.GetConfig && fx.GetConfig(); if (!cfg || !cfg.m_PreConfigs || !cfg.m_PreConfigs.length) return -1;
    const lb = "" + fx.GetLabelName(), c = this.calledPre[lb];
    if (typeof c == "number" && cfg.m_PreConfigs[c]) return c;
    const k = cfg.GetCurrentPreConf(), p = cfg.m_PreConfigs[k];
    return (p && !p.m_Proposed && this.draft && this.draft.presetShown(lb, "" + (p.m_Name || ""))) ? k : -1;
  }
  public presetLabel(i: number): string {
    const p = this.guardarFx && this.guardarFx.GetConfig().m_PreConfigs[i];
    return p ? ("" + (p.m_Name || i + 1)).replace(/_/g, " ") : "";
  }
  /** las otras capas que también cambiaron (se guardan como están, en su preset activo) */
  public guardarOtras(): string[] {
    if (!this.draft) return [];
    const me = this.guardarFx ? "" + this.guardarFx.GetLabelName() : "";
    return this.draft.changedLabels().filter((l) => l != me);
  }
  public guardarEnPreset(confirmed: boolean = false): void {
    if (this.confirmPreset && !confirmed) { this.guardarStep = "confirm"; this.tickSoon(); return; }
    if (!this.guardarFx || this.guardarPre < 0) { this.guardarCommit("en el proyecto"); return; }
    const fx = this.guardarFx, X = this.guardarPre, name = this.presetLabel(X);
    if (this.history) this.history.record(fx, "guardar en " + name);
    if (!this.draft.saveInto(fx, X)) { this.guardarMsg = "No se pudo: ese preset ya no está"; this.tickSoon(); return; }
    this.calledPre["" + fx.GetLabelName()] = X;
    if (this.channel) this.channel.send({ verb: "preconfigset", label: "" + fx.GetLabelName(), i: X, hard: true });
    this.guardarCommit("en «" + name + "»");
  }
  public guardarNuevo(): void {
    const fx = this.guardarFx; if (!fx) return;
    const name = ("" + (this.newPresetName || "")).trim(); if (!name) { this.guardarMsg = "Poné un nombre para el preset nuevo"; this.tickSoon(); return; }
    if (this.history) this.history.record(fx, "preset nuevo " + name);
    const ni = this.draft.saveNew(fx, name, this.guardarPre);
    if (ni < 0) { this.guardarMsg = "No se pudo crear el preset"; this.tickSoon(); return; }
    this.calledPre["" + fx.GetLabelName()] = ni;
    if (this.presetWheel) this.presetWheel.setLayer(fx);
    this.guardarCommit("como «" + name + "»");
  }
  /** sin presets en ninguna capa: guarda el proyecto tal cual */
  public guardarProyecto(): void { this.guardarCommit("el proyecto"); }
  public guardarVolver(): void {
    if (this.history && this.draft) this.history.record(this.allFx(), "volver a lo guardado");
    this.guardarOpen = false;
    this.draftDiscard();
  }
  private guardarCommit(what: string): void {
    this.guardarMsg = "Guardando " + what + "…"; this.refreshAll();
    this.saveProject().then((ok) => {
      if (ok) { this.guardarOpen = false; this.guardarMsg = ""; if (this.presetWheel) this.presetWheel.flash("guardado " + what); }
      else this.guardarMsg = this.saveState || "No se guardó";
      this.refreshAll();
    });
  }
  /** #918 H2 — versiones: mismo contrato en el Lab (/e/<slug>/mol-versions) y en el Director (/proj-versions) */
  public versionsOpen: boolean = false;
  public versions: any[] = [];
  public versionsMsg: string = "";
  private versionUrl(kind: string): string { return this.saveUrl.replace(/-save$/, "-" + kind); }
  private rpc(url: string, params: any): Promise<any> {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
      body: JSON.stringify({ jsonrpc: "2.0", method: "call", params }) })
      .then((r) => r.json()).then((j) => (j && j.result) || { ok: false, error: (j && j.error && j.error.message) || "error" });
  }
  /** el Lab manda UTC "AAAA-MM-DD hh:mm:ss"; el Director, ISO con huso */
  public versionDate(d: string): string {
    try { const t = new Date(d.indexOf("T") < 0 ? d.replace(" ", "T") + "Z" : d);
      return isNaN(t.getTime()) ? d : t.toLocaleString(); } catch (e) { return d; }
  }
  public toggleVersions(): void {
    this.versionsOpen = !this.versionsOpen;
    if (!this.versionsOpen) return;
    this.versionsMsg = "Cargando…"; this.versions = [];
    this.rpc(this.versionUrl("versions"), {}).then((r) => {
      this.versions = r.ok ? (r.versions || []) : [];
      this.versionsMsg = r.ok ? (this.versions.length ? "" : "Todavía no hay versiones: cada Guardar deja una.") : ("No se pudo: " + r.error);
    }).catch(() => this.versionsMsg = "Sin conexión");
  }
  public restoreVersion(v: any): void {
    if (!window.confirm("¿Volver a la versión v" + v.number + "? Lo actual queda guardado en el historial sólo si lo guardaste antes.")) return;
    this.versionsMsg = "Restaurando v" + v.number + "…";
    this.rpc(this.versionUrl("restore"), { version: v.number }).then((r) => {
      if (r.ok) { if (this.touchEdit) this.touchEdit.log("restore", { from: v.number }); window.location.reload(); }
      else this.versionsMsg = "No se restauró: " + r.error;
    }).catch(() => this.versionsMsg = "Sin conexión");
  }
  /** #918 P10 — «la persona»: la carta LDP de una persona (servida por el Lab en /e/<slug>/mol-io) mueve
   *  sol y luna. El Lab calcula los params (un solo lugar del mapeo); acá sólo se aplican y viajan al Player. */
  public personaUrl: string = (() => { try { const m = new URLSearchParams(window.location.search).get("mol") || "";
    const r = /^(\/e\/[^\/?#]+)\/mol\//.exec(m); return r ? r[1] + "/mol-io" : ""; } catch (e) { return ""; } })();
  public personas: any[] = [];
  public personaId: string = "";
  public personaMsg: string = "";
  private loadPersonas(): void {
    if (!this.personaUrl || (this.channel && this.channel.isPlayer())) return;
    this.rpc(this.personaUrl, {}).then((r) => { this.personas = (r.ok && r.personas) || []; if (this.presetWheel) this.presetWheel.render(); this.tickSoon(); }).catch(() => {});
  }
  public choosePersona(id: string): void {
    this.personaId = id;
    if (!id) return;
    this.personaMsg = "…";
    this.rpc(this.personaUrl, { persona: Number(id) }).then((r) => {
      if (!r.ok) { this.personaMsg = "No se pudo: " + r.error; return; }
      this.applyPersonaParams(r.params || {}, r.estado);
      if (this.channel) this.channel.send({ verb: "persona", params: r.params || {}, estado: r.estado || "" });
      if (this.touchEdit) this.touchEdit.log("persona", { id: r.persona && r.persona.id });
      this.personaMsg = ""; if (this.presetWheel) this.presetWheel.render();
    }).catch(() => this.personaMsg = "Sin conexión");
  }
  /** {"sol.pos_cuad_x": n, "luna.texture": i, …}: los números van al VAL del preset activo (como el touch);
   *  `texture` es un índice (las texturas no interpolan, igual que en los estados de proyecto). */
  public applyPersonaParams(params: any, estado?: string): void {
    if (!this.m_Console) return;
    /* L7 — «el cielo acompaña al sol» (opcional, lo decide el binding): primero el estado de día, con corte duro
       para que su transición no arrastre las posiciones; después los valores de la carta encima. */
    if (estado && this.projectStates) {
      const i = this.projectStates.states().findIndex((st: any) => ("" + st.m_Name) == estado);
      if (i >= 0) this.projectStates.call(i, 0);
    }
    const TE = this.touchEdit, seen: any[] = [];
    if (TE) TE.applying = true;          /* un solo mensaje «persona» al Player, no un valueset por param */
    try {
      for (const k of Object.keys(params)) {
        const i = k.indexOf("."); if (i < 0) continue;
        const label = k.slice(0, i), pname = k.slice(i + 1), v = Number(params[k]);
        const fx = this.m_Console.m_EffectManager.m_AllEffects.find((e: any) => ("" + e.GetLabelName()) == label);
        if (!fx || isNaN(v)) continue;
        if (this.history && seen.indexOf(fx) < 0) { this.history.record(fx, "persona"); seen.push(fx); }
        if (pname == "texture") {
          const P = fx.GetConfig().m_ParamsByName[pname];
          if (P && v >= 0 && v < P.GetValuesCount()) P.SetIndexValue(v);
        } else if (TE) TE.setNumber(fx, pname, v);
      }
    } finally { if (TE) TE.applying = false; }
  }
  /////////////////////////////////////////////
  /*- moControl definitions, for control -*/
  //@ViewChild('moControl') moControl: ElementRef;
  public moControlDisplay:boolean = false;
  containers: HtmlContainer[] = [];
  /////////////////////////////////////////////
  public moFileName: any = "No File (.MOL)";

  @ViewChild('moCanvas') moCanvas: ElementRef;

  @ViewChild(MoControl) moControlComp : MoControl;
  /////////////////////////////////////////////
  //- Listeners -//
  public configDblClick: () => void;
  public globalKeyDown: () => void;

  constructor(
    private renderer: Renderer2,
    private factory: ComponentFactoryResolver,
    private injector: Injector,
    private appRef: ApplicationRef,
    private config: MoConfigService,
    private control: MoControlService
  ){}

  public ngOnInit(): void {
    this.configDblClick = this.renderer.listen("document", 'dblclick', (e) => {
      console.log( e.target, e.target.className, e.target.getAttribute("id") );
      //if(e.target.className !== "moObject" && e.target.className !== "moHeader" && e.target.className !== "moldeobutton"){
      if (e.target.getAttribute("id") === "moConnect") {
          this.showWheel(e);
      }
    });
    //this.loadNewMol("./assets/molrepos/01_Icon");
  }

  public ngDoCheck(): void {
    if(!this.moWheelDisplay){
      if(this.globalKeyDown){
          this.globalKeyDown(); //Remove the KeyDown Listener
      }
    }
  }

  public ngAfterViewInit(): void {}

  public autoLayout(): void {
    console.log("Init Automatic LayOut");
    let posY = [];
    let posX = [];
    for(let i=0;i<this.moConfig.nativeElement.children.length;i++){
      posY[i] = parseInt(this.moConfig.nativeElement.children[i].children[0].style.top.replace("px",""));
      posX[i] = parseInt(this.moConfig.nativeElement.children[i].children[0].style.left.replace("px",""));
      if(posY[i] % 60 !== 0){
        posY[i] = Math.round(posY[i] / 60) * 60;
      }
      if(posX[i] % 60 !== 0){
        posX[i] = Math.round(posX[i] / 60) * 60;
      }
      this.moConfig.nativeElement.children[i].children[0].style.top = posY[i]+"px";
      this.moConfig.nativeElement.children[i].children[0].style.left = posX[i]+"px";
    }
    console.log("Automatic LayOut Ended");
  }

  /** #918 D2/F15 — aplica un mensaje del canal por los mismos caminos que la interfaz (Player y reproducir toma) */
  applyRemote(m: any) {
    const W = this.presetWheel, PS = this.projectStates, TE = this.touchEdit;
    if (!m || !m.verb || !W) return;
    const byLabel = (l: string) => this.m_Console.m_EffectManager.m_AllEffects.find((e: any) => ("" + e.GetLabelName()) == l);
    if (m.verb == "mode") { W.mode = m.mode; return; }
    if (m.verb == "undo") { this.doUndo(); return; }
    if (m.verb == "redo") { this.doRedo(); return; }
    if (m.verb == "play") { if (!PS.playing) PS.play(m.group); return; }
    if (m.verb == "pause") { PS.pause(); return; }
    if ((m.verb == "preconfigset" || m.verb == "preconfigsave") && W.selectByLabel(m.label)) {
      if (m.mode) W.mode = m.mode;
      if (m.verb == "preconfigset") W.call(m.i, !!m.hard); else W.capture(m.i);
      return;
    }
    if (m.verb == "propose" && W.selectByLabel(m.label)) { W.propose(m.seed); return; }
    if (m.verb == "proposekeep" && W.selectByLabel(m.label)) { W.keepProposal(m.i); return; }
    if (m.verb == "proposedrop" && W.selectByLabel(m.label)) { W.dropProposals(); return; }
    if (m.verb == "objectenable" || m.verb == "objectdisable") {
      const fx = byLabel(m.label); if (fx) { if (m.verb == "objectenable") fx.Activate(); else fx.Deactivate(); }
      return;
    }
    if (m.verb == "persona") { this.applyPersonaParams(m.params || {}, m.estado); return; }
    if (m.verb == "valueset") {
      const fx = byLabel(m.label);
      if (fx) { if (this.history && m.rec !== false) this.history.record(fx, "mover"); TE.applying = true; TE.setNumber(fx, m.param, m.value, m.sub || 0); TE.applying = false; }
    }
  }

  public showWheel(e:any): void {
    this.moWheelDisplay = true;
    this.moWheel.nativeElement.style.left = e.clientX-40+"px";
    this.moWheel.nativeElement.style.top = e.clientY-40+"px";
    ///////////////////////////
    this.globalKeyDown = this.renderer.listen("document", "keydown", (e) => {
      console.log(e.key);
    });
  }

  public showmoEditView(e:any=false) : void {
    console.log("showmoEditView");
    this.moEditDisplay = !this.moEditDisplay;
    if (this.touchEdit) this.touchEdit.enabled = this.moEditDisplay;
    this.draftOnEdit(this.moEditDisplay);
    if (this.notes) this.notes.setEdit(this.moEditDisplay);
    this.tickSoon();
    /*if (this.moCanvas && this.moCanvas.nativeElement.getAttribute("class")=="hideme" ) {
      this.moCanvas.nativeElement.setAttribute("class","showme");
      this.moConfig.nativeElement.setAttribute("class","showme");
    } else {
      this.moCanvas.nativeElement.setAttribute("class","hideme");
      this.moConfig.nativeElement.setAttribute("class","hideme");
    }*/
  }

  public showmoControlView(e:any=false) : void {
    console.log("showmoControlView");
    this.moControlDisplay = !this.moControlDisplay;
    //this.moControlComp.toggleShow();
    /*if (this.moControl && this.moControl.nativeElement.getAttribute("class")=="hideme" ) {
      this.moControl.nativeElement.setAttribute("class","showme");
    } else {
      this.moControl.nativeElement.setAttribute("class","hideme");
    }*/
  }

  public newMOObject(c: string, x:number, y:number, n:string, p:any, k:string): void {
    //Type, PosX, PosY, Name, Params
    //Hide moWheel
    this.moWheelDisplay=false;

    //Push moComponent to moConfig
    const container = new HtmlContainer(this.moConfig.nativeElement, this.appRef, this.factory, this.injector);
    let componentRef;
    switch(c) {
       case 'erase':
           componentRef = container.attach(MoErase);
           break;
       case 'icon':
           componentRef = container.attach(MoIcon);
           break;
       default:
           componentRef = container.attach(MoDefaultComponent);
           componentRef.instance.objectname = c;
    }

    if(x == undefined && y == undefined){
      componentRef.instance.posX = this.moWheel.nativeElement.style.left.replace("px","");
      componentRef.instance.posY = this.moWheel.nativeElement.style.top.replace("px","");
    }else{
      componentRef.instance.posX = x;
      componentRef.instance.posY = y;
    }

    if(n == undefined){
      componentRef.instance.name = c;
    }else{
      componentRef.instance.name = n;
    }
    console.log(typeof p);
    if(p != undefined){
      let newParams:any = [];
      for (let i = 3; i < p.length; i++) {
        let att_name = p[i]._attributes.name;
        let att_values = [];
        for (let d = 0; d < p[i].VAL[0].D.length; d++) {
          att_values[d] = p[i].VAL[0].D[d]._text;
        }
        newParams[i-3] = [att_name, att_values];
      }
      componentRef.instance.params = newParams;
    }

    if(k == undefined){
      componentRef.instance.key = "";
    }else{
      componentRef.instance.key = k;
    }

    this.containers.push(container);

    //Log to Console
    console.log("moObject type "+componentRef.instance.type+" created sucessfully!");
  }

  public _newMOObject( mob : any, x:number, y:number ) {

    this.moWheelDisplay=false;
    console.log("_newMOObject: ", mob );
    if (mob==undefined) return;

    //Push moComponent to moConfig
    const container = new HtmlContainer(this.moConfig.nativeElement, this.appRef, this.factory, this.injector);
    let componentRef;
    switch(""+mob.GetName()) {
       /*case 'erase':
           componentRef = container.attach(MoErase);
           break;*/
       /*case 'icon':
           componentRef = container.attach(MoIcon);
           break;*/
       default:
           componentRef = container.attach(MoDefaultComponent);
           componentRef.instance.setMob(mob);
           componentRef.instance.Console = this.m_Console;
    }

    if(x == undefined && y == undefined){
      componentRef.instance.posX = this.moWheel.nativeElement.style.left.replace("px","");
      componentRef.instance.posY = this.moWheel.nativeElement.style.top.replace("px","");
    }else{
      componentRef.instance.posX = x;
      componentRef.instance.posY = y;
    }

    componentRef.instance.motype = mob.GetName();
    componentRef.instance.type = mob.GetName();
    componentRef.instance.name = mob.GetConfigName()+".cfg";
    componentRef.instance.title = mob.GetLabelName();

    var p : any = mob.m_Config.m_Params;
    if (p && true) {
      let newParams:any = [];
      for (let i = 3; i < p.length; i++) {
        let att_name = p[i].m_ParamDefinition.m_Name;
        let att_values = [];
        if (p[i].m_Values.length) {
          for (let d = 0; d < p[i].m_Values[0].m_List.length; d++) {
            att_values[d] = p[i].m_Values[0].m_List[d].ToText();
          }
        }
        newParams[i-3] = [att_name, att_values];
      }
      componentRef.instance.params = newParams;
      console.log(componentRef.instance.params);
    }

/*    console.log(typeof p);
    if(p != undefined){
      let newParams:any = [];
      for (let i = 3; i < p.length; i++) {
        let att_name = p[i]._attributes.name;
        let att_values = [];
        for (let d = 0; d < p[i].VAL[0].D.length; d++) {
          att_values[d] = p[i].VAL[0].D[d]._text;
        }
        newParams[i-3] = [att_name, att_values];
      }
      componentRef.instance.params = newParams;
    }
*/

/*
    if(k == undefined){
      componentRef.instance.key = "";
    }else{
      componentRef.instance.key = k;
    }
*/
    this.containers.push(container);

    //Log to Console
    console.log("moObject type "+componentRef.instance.type+" created sucessfully!");

  }

  public createMOObject( mob_plugin_def : any, x:number, y:number ) {
    var mob: any = undefined;
    console.log("createMOObject:",mob_plugin_def);
    try {
      //ask for label name and configname: icon_noname_00
      var MobDef : moMobDefinition = new moMobDefinition();
      MobDef.SetName( mob_plugin_def.m_Name );
      MobDef.SetConfigName( "noname" );
      MobDef.SetLabelName( "noname" );
      MobDef.SetKeyName( "K" );
      MobDef.SetType(mob_plugin_def.m_MoldeoObjectType)
      //  must be last index of the regroup
      //param_obj_index =
      //MobDef.SetConsoleParamIndex();
      //MobDef.SetConsoleValueIndex(param_obj_val_index);
      MobDef.SetActivate( true );
      //console.log("LoadObject:", MobDef);

      mob = this.m_Console.LoadObject( MobDef );
      if (mob) {
        mob.Init( _ => {
          this.m_Console.UpdateMoldeoIds();
          console.log("Created:", mob);
          this._newMOObject( mob, x, y );
        });
      }
    } catch(err) {
      console.error(err,mob);
    }
  }

  public loadNewMol(path:string): void{
    let this_ = this;
    //let projectName = path.substr(path.lastIndexOf('/') + 1);
    let projectName = path;

    let moFile = new XMLHttpRequest();
    //moFile.open("GET", path+"/"+projectName+".mol", true);
    moFile.open("GET", moCacheBust(path), true);
    moFile.onreadystatechange = function (){
      if(moFile.readyState === 4){
        if(moFile.status === 200 || moFile.status == 0){
          let xml = this_.config.loadXML(moFile.responseText);

          let preeffects = xml.MOCONFIG[0].CONFIGPARAMS[0].PARAM[4];
          for (let i = 0; i < preeffects.VAL.length; i++) {
            this_.loadCFG(path, preeffects.VAL[i].D[1]._text[0], preeffects.VAL[i].D[0]._text[0], 0, i, preeffects.VAL[i].D[5]._text[0]);
          }

          let effects = xml.MOCONFIG[0].CONFIGPARAMS[0].PARAM[5];
          for (let i = 0; i < effects.VAL.length; i++) {
            this_.loadCFG(path, effects.VAL[i].D[1]._text[0], effects.VAL[i].D[0]._text[0], 1, i, effects.VAL[i].D[5]._text[0]);
          }

        }
      } else {
        console.error("moFile error:", moFile);
      }
    }
    moFile.send(null);

    this.moFileName = projectName;
  }

  public saveNewMol(): void{}

  public loadCFG(path:string, cfg_name:string, cfg_type:string, obj:number, index:number, key:string): void{
    let this_ = this;

    let cfgFile = new XMLHttpRequest();
    cfgFile.open("GET", moCacheBust(path+"/"+cfg_name+".cfg"), true);
    cfgFile.onreadystatechange = function (){
      if(cfgFile.readyState === 4){
        if(cfgFile.status === 200 || cfgFile.status == 0){
          let xml = this_.config.loadXML(cfgFile.responseText);
          this_.newMOObject(cfg_type, 300+200*obj, 80+80*index, cfg_name, xml.MOCONFIG[0].CONFIGPARAMS[0].PARAM, key);
        }
      }
    }
    cfgFile.send(null);

  }

  ngOnChanges(changes: SimpleChanges) {

      console.log("MoldeojsInterfaceComponent::ngOnChanges > changes:", changes);
      if (changes["mol"]) {
        //const mol : string = changes["mol"];
        //this.loadNewMol( changes["mol"].currentValue );
      }
      if (changes["moldeojsview"]) {
        console.log("moldeojsview:", changes["moldeojsview"].currentValue);
        (window as any).moView = this.moldeojsview;   /* el círculo de tiempo usa captura y pantalla completa del visor */
        this.moldeojsview.loaded.subscribe( (evt) => {
          if (evt=="effects_loaded") {

          }
          if (evt=="effects_started") {
            //TODO: start reading in real time some values please
            console.log('View Sample Loaded!', evt, this.moldeojsview.GetConsole().GetConfigName())
            this.loadedSample();
          }
        } );
      }
  }

  public loadedSample() : void {
    console.log("moldeojs-interface loadedSample!")
    this.m_Console = this.moldeojsview.GetConsole();
    /* #918 P8: las capas se pueden leer desde expresiones: sol.pos_cuad_y */
    moSetObjectScope(this.m_Console.m_EffectManager.m_AllEffects);
    this.escenaFx = this.m_Console.m_EffectManager.m_AllEffects.find((e: any) => ("" + e.GetLabelName()) == "escena") || null;
    this.readEscena();
    /* #918 E1: tocar/arrastrar capas sobre la pantalla en modo edición */
    if (!this.touchEdit) {
      this.touchEdit = new moTouchEdit(this.m_Console, () => [this.moCanvas && this.moCanvas.nativeElement]);
      this.touchEdit.enabled = this.moEditDisplay;
      (window as any).moTouchEdit = this.touchEdit;
    }
    /* #918 E1.5: rueda de presets (borrador) */
    if (!this.presetWheel) {
      this.projectStates = new moProjectStates(this.m_Console);
      (window as any).moProjectStates = this.projectStates;
      this.presetWheel = new moPresetWheel(this.m_Console, this.projectStates);
      this.presetWheel.onCall = (fx, i) => {
        if (fx && !fx.isProject) this.calledPre["" + fx.GetLabelName()] = i;
        if (this.touchEdit) this.touchEdit.log("preset", { fx: "" + fx.GetLabelName(), i, name: "" + fx.GetConfig().m_PreConfigs[i].m_Name });
      };
      this.touchEdit.onSelect = (fx) => { if (fx) this.presetWheel.setLayer(fx); };
      this.presetWheel.onCapture = (fx, i) => this.touchEdit && this.touchEdit.log("capture", { fx: "" + fx.GetLabelName(), i, name: "" + fx.GetConfig().m_PreConfigs[i].m_Name });
      (window as any).moPresetWheel = this.presetWheel;
      this.presetWheel.history = this.history;
      /* UI-R: la rueda es también la del proyecto (ver arriba, proyectoView) */
      this.presetWheel.projectItems = () => this.projectItems();
      this.presetWheel.onView = (v) => { this.proyectoView = v == "proyecto"; if (!this.proyectoView) { this.renaming = false; } this.tickSoon(); };
      this.presetWheel.render();
      /* #918 D2: canal Control → Player */
      const ch = new moChannel();
      this.channel = ch;
      this.presetWheel.channel = ch; this.projectStates.channel = ch; this.touchEdit.channel = ch;
      /* #918 F15: las otras tres esferas + REC (el canal pasa por la toma) */
      const W = this.presetWheel, PS = this.projectStates, TE = this.touchEdit;
      this.objectsSphere = new moObjectsSphere(this.m_Console);
      this.paramsSphere = new moParamsSphere();
      this.timeSphere = new moTimeSphere(PS);
      this.objectsSphere.channel = ch;
      this.paramsSphere.touchEdit = TE; this.paramsSphere.history = this.history;
      this.timeSphere.wheel = W;
      (window as any).moSpheres = { objects: this.objectsSphere, params: this.paramsSphere, time: this.timeSphere };
      { // B3c — tomas guardadas con el proyecto: mismo directorio que el .mol
        const molp = new URLSearchParams(window.location.search).get("mol") || "";
        if (molp) this.timeSphere.loadTakes(molp.replace(/[^\/]*$/, "") + moTimeSphere.TAKE_FILE);
      }
      const focus = (fx: any) => {
        if (!fx || fx.isProject) return;
        W.setLayer(fx); this.objectsSphere.setFocus(fx); this.paramsSphere.setFocus(fx);
      };
      this.objectsSphere.onFocus = focus;
      this.touchEdit.onSelect = (fx) => focus(fx);
      W.onLayer = (fx) => { if (fx && !fx.isProject) { this.objectsSphere.setFocus(fx); this.paramsSphere.setFocus(fx); } };
      /* A MANO (FCA 08-dic, L10): si una capa declara params `a_mano` en su .cfg, el foco arranca ahí (la esfera ∿ abre con esos);
         sin `a_mano` en ningún .cfg (L07/L08/L09) queda como antes */
      const EM = this.m_Console.m_EffectManager;
      const conMano = [].concat(EM.Effects() || [], EM.PreEffects() || [], EM.PostEffects() || []).find((fx: any) => {
        const cfg = fx && fx.GetConfig && fx.GetConfig();
        return cfg && (cfg.m_Params || []).some((P: any) => P && P.m_XmlAttributes && P.m_XmlAttributes["a_mano"] !== undefined);
      });
      if (conMano) focus(conMano);
      const f0 = conMano || (W.layer() && !W.layer().isProject ? W.layer() : (EM.Effects() || [])[0]);
      if (f0) { this.objectsSphere.setFocus(f0); this.paramsSphere.setFocus(f0); }
      const prevChange = PS.onChange;
      PS.onChange = () => { if (prevChange) prevChange(); this.timeSphere.render(); };
      const rawSend = ch.send.bind(ch);
      let mute = false;
      ch.send = (m: any) => { if (mute) return; this.timeSphere.tap(m); rawSend(m); };
      /* reproducir la toma: se aplica acá en silencio y se manda UNA vez al Player tal cual se grabó */
      this.timeSphere.apply = (m: any) => {
        mute = true;
        try { this.applyRemote(m); } finally { mute = false; }
        rawSend(m);
        W.render(); this.paramsSphere.render(); this.objectsSphere.render();
      };
      if (ch.isPlayer()) {
        document.body.classList.add("mo-player");
        ch.onMessage = (m: any) => this.applyRemote(m);
      } else {
        if (this.notasUrl) this.initNotes();   /* L09 PASO 5: nunca en la pestaña Player */
        if (this.saveUrl) {
          this.initDraft();                    /* L09 PASO 4b: borrador sólo en el editor */
          /* ajuste (a): en EDIT, mantener apretado un preset ya no lo pisa: abre el menú 💾 apuntando a ese preset */
          W.onHold = (fx: any, i: number) => { if (!this.moEditDisplay || !fx || fx.isProject) return false; this.openGuardar(fx, i); return true; };
        }
      }
      this.presetWheel.onMode = (m) => this.touchEdit && this.touchEdit.log("mode", { mode: m });
      this.loadPersonas();
      this.touchEdit.history = this.history;
      (window as any).moHistory = this.history;
      window.addEventListener("keydown", (e: KeyboardEvent) => {
        const tg: any = e.target; if (tg && (tg.tagName == "INPUT" || tg.tagName == "TEXTAREA" || tg.tagName == "SELECT")) return;
        if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key == "g" || e.key == "G") && this.moEditDisplay) { this.graphView = !this.graphView; }
      });
      window.addEventListener("keydown", (e: KeyboardEvent) => {
        if (!(e.ctrlKey || e.metaKey) || (e.key != "z" && e.key != "Z" && e.key != "y")) return;
        const t: any = e.target; if (t && (t.tagName == "INPUT" || t.tagName == "TEXTAREA")) return;
        e.preventDefault();
        if (e.key == "y" || e.shiftKey) this.doRedo(); else this.doUndo();
      });
    }
    if (!(this as any).teclas) (this as any).teclas = new Teclas(() => this.m_Console, () => this.moEditDisplay);
    let cName : any = this.m_Console.GetConfigName();
    let cFile : moFile = new moFile(cName);
    if (!this.projectRenamed) this.moFileName = cFile.GetFileName();
    this.loadMobNodes();

    //activate mob by type to show on interface other views to same objects
    //Decomposition
    this.PreEffects = this.m_Console.m_EffectManager.PreEffects();

    //Composition (all possible effects, also a scene is an effect wich can regroup new DEC/COM/POST )
    this.Effects = this.m_Console.m_EffectManager.Effects();

    //Post Composition : (after effects)
    this.PostEffects = this.m_Console.m_EffectManager.PostEffects();

    //IO Device :
    this.IODevices = this.m_Console.m_pIODeviceManager.IODevices();

    //Resources
    this.Resources = this.m_Console.m_pResourceManager.Resources();

    //refresh MOB plugins available
    this.PluginsDefinitionsMap = PluginsDefinitionsMap;
    this.PluginsDefinitions = PluginsDefinitions;
    this.PluginsDefinitionsMapType = PluginsDefinitionsMapType;
    this.PluginsDefinitionsMapTypes = PluginsDefinitionsMapTypes;
    this.PluginsDefinitionsMapTypeArray = PluginsDefinitionsMapTypeArray;
    this.moMoldeoObjectTypeToText = moMoldeoObjectTypeToText;

  }

  public spiralPosition( position : number ) : any {
    // position: %
    // devuelve spiralPosition > 2d point
  }

  public tablePosition( position : number, total : number, cells_w : number = 3, cells_h : number = 3 ) : any {
    // tablePosition
    let max = Math.floor(cells_w*cells_h);
    let offset = Math.floor( position );
    let y = Math.floor( offset / cells_w );
    let x = offset - y * cells_w;
    console.log(position,x,y);
    return { x: x, y: y }
  }

  public loadMobNodes() : void {
    let nobs = this.m_Console.m_MoldeoObjects.length;
    this.m_Console.m_MoldeoObjects.forEach( ( mob_node, index, arr ) => {
      console.log( index, mob_node );
      if (mob_node) {
        var pos = this.tablePosition( index , nobs );
        this._newMOObject( mob_node, 300 + pos.x*130, 120 + pos.y*120  );
        /*
        this_.newMOObject(cfg_type,
          300+200*obj,
          80+80*index,
          cfg_name,
          xml.MOCONFIG[0].CONFIGPARAMS[0].PARAM,
          key);
        */

      }
    });
  }

}
