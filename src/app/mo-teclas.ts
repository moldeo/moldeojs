/**
 * LAS TECLAS DE UN PROYECTO: cada efecto del .mol trae su tecla (Q, W, E…), y hasta ahora la web la leía pero nadie la atendía.
 * Sólo para los proyectos que lo piden con el parámetro `teclas` en 1, para que ninguna obra publicada cambie sin querer.
 * La tecla deja encendido ese efecto y apaga los otros que tienen tecla; con mayúsculas (Shift) lo suma o lo saca sin tocar al resto. Los que no tienen tecla (el fondo) quedan como están.
 */
export class Teclas {
  private oye = (e: KeyboardEvent) => this.tecla(e);
  constructor(private consola: () => any, private ocupado: () => boolean) { window.addEventListener("keydown", this.oye); }
  private pide(): boolean { const c = this.consola(), f = c && c.m_Config; if (!f) return false; const i = f.GetParamIndex("teclas"); if (!(i >= 0)) return false; const v = f.GetParam(i).GetValue(); return !!v && v.GetSubValue(0).Int() > 0; }
  private tecla(e: KeyboardEvent) {
    const t: any = e.target; if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !e.key || e.key.length != 1 || this.ocupado() || t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; if (!this.pide()) return;
    const nombre = (x: any) => { const d = x && x.GetMobDefinition(); return d ? String(d.GetKeyName() || "").trim().toUpperCase() : ""; }, E = (this.consola().m_EffectManager.Effects() as any[]).filter((x) => nombre(x)), yo = E.filter((x) => nombre(x) == e.key.toUpperCase()); if (!yo.length) return;
    if (e.shiftKey) { for (const x of yo) if (x.Activated()) x.Deactivate(); else x.Activate(); } else for (const x of E) if (yo.indexOf(x) >= 0) { if (!x.Activated()) x.Activate(); } else if (x.Activated()) x.Deactivate();
  }
  soltar() { window.removeEventListener("keydown", this.oye); }
}
