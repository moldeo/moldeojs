/**
 * LA PRIMERA VEZ, CÓMO MOVERSE (31-dic-2026, antes de que entre Esteban). En pantalla común el bosque no decía que se arrastra para mirar, con qué se camina ni que un árbol se puede tocar.
 * Un renglón sobre la barra, que se va cuando la persona ya caminó o fue hasta un árbol, y no vuelve en ese navegador. Con el casco no sale: ahí hablan los controles.
 */
const LLAVE = "moBosqueGuia";
export class Guia {
  private e: HTMLElement = null; private hecha = false;
  private invitar() {
    const e = this.e = document.createElement("div"), a = document.createElement("a"), t = document.createElement("p"); e.id = "bosque3d-guia"; e.setAttribute("role", "status");
    e.style.cssText = "position:fixed;left:50%;bottom:" + this.alto + "px;transform:translateX(-50%);z-index:38;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);padding:14px 18px;border-radius:12px;background:rgba(11,21,27,.86);color:#eef9f6;font:400 15px/1.45 system-ui,sans-serif;text-align:center;text-wrap:balance";
    t.style.margin = "0 0 12px"; const b = this.brote; t.textContent = b ? "Tu primer proyecto ya brotó. Con cada pieza le crece una rama." : "Esta es tu tierra. Cada proyecto es un árbol, y cada pieza, una rama."; a.href = b ? "/my/studio/pieza/nueva?project_id=" + Math.round(b.proyecto) : "/my/studio/proyectos#nuevo"; a.target = "_top"; a.textContent = b ? "Crear la primera pieza" : "Crear mi primer proyecto"; a.style.cssText = "display:inline-block;color:#04070b;background:#7fe0d0;border-radius:22px;padding:10px 20px;font-weight:600;text-decoration:none"; e.appendChild(t); if (this.crea) e.appendChild(a); else if (b) { t.textContent = "Este proyecto recién brotó. Con cada pieza le crece una rama."; t.style.margin = "0"; } else { t.textContent += " Cuando te inviten a un proyecto, crece acá."; t.style.margin = "0"; } document.body.appendChild(e);
  }
  constructor() { try { this.hecha = localStorage.getItem(LLAVE) == "1"; } catch (e) { /* sale */ } }
  /** `ver` = hay bosque a la vista y nada encima; `anduvo` = ya se movió por su cuenta */
  cuadro(ver: boolean, anduvo: boolean) {
    if (this.nuevo) { if (!ver) this.sacar(); else if (!this.e) this.invitar(); else this.e.style.bottom = this.alto + "px"; return; }
    if (this.hecha) return; if (anduvo) { this.hecha = true; try { localStorage.setItem(LLAVE, "1"); } catch (e) { /* sin guardar */ } this.sacar(); return; }
    if (!ver) { this.sacar(); return; } if (this.e) return;
    const dedo = !!window.matchMedia && window.matchMedia("(pointer:coarse)").matches, e = this.e = document.createElement("div"); e.id = "bosque3d-guia"; e.setAttribute("role", "status");
    e.style.cssText = "position:fixed;left:50%;bottom:82px;transform:translateX(-50%);z-index:38;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);padding:10px 16px;border-radius:12px;background:rgba(11,21,27,.86);color:#eef9f6;font:400 15px/1.45 system-ui,sans-serif;text-align:center;text-wrap:balance;pointer-events:none";
    e.textContent = dedo ? "Arrastrá para mirar. Con dos dedos, caminás. Tocá un árbol para acercarte." : "Arrastrá para mirar. Caminá con las flechas o W A S D. Hacé clic en un árbol para acercarte."; document.body.appendChild(e);
  }
  /** sin proyectos todavía: la invitación queda siempre a la vista, con el botón para crear el primero */ nuevo = false; /** puede crear proyectos en esta cuenta */ crea = true; /** el único proyecto, si todavía no tiene piezas: se invita a crear la primera */ brote: any = null; /** a cuántos px del borde: arriba de la barra, si hay */ alto = 24;
  sacar() { if (this.e) { this.e.remove(); this.e = null; } }
}
