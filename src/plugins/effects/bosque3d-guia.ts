/**
 * LA PRIMERA VEZ, CÓMO MOVERSE (31-dic-2026, antes de que entre Esteban). En pantalla común el bosque no decía que se arrastra para mirar, con qué se camina ni que un árbol se puede tocar.
 * Un renglón sobre la barra, que se va cuando la persona ya caminó o fue hasta un árbol, y no vuelve en ese navegador. Con el casco no sale: ahí hablan los controles.
 */
const LLAVE = "moBosqueGuia", VISTOS = "moBosqueVecinos";
export class Guia {
  private e: HTMLElement = null; private hecha = false;
  private invitar() {
    const e = this.e = document.createElement("div"), a = document.createElement("a"), t = document.createElement("p"); e.id = "bosque3d-guia"; e.setAttribute("role", "status");
    e.style.cssText = "position:fixed;left:50%;bottom:" + this.alto + "px;transform:translateX(-50%);z-index:38;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);padding:14px 18px;border-radius:12px;background:rgba(11,21,27,.86);color:#eef9f6;font:400 15px/1.45 system-ui,sans-serif;text-align:center;text-wrap:balance";
    t.style.margin = "0 0 12px"; const b = this.brote; t.textContent = b ? "Tu primer proyecto ya brotó. Con cada pieza le crece una rama." : "Esta es tu tierra. Cada proyecto es un árbol, y cada pieza, una rama."; a.href = b ? "/my/studio/pieza/nueva?project_id=" + Math.round(b.proyecto) : "/my/studio/proyectos#nuevo"; a.target = "_top"; a.textContent = b ? "Crear la primera pieza" : "Crear mi primer proyecto"; a.style.cssText = "display:inline-block;color:#04070b;background:#7fe0d0;border-radius:22px;padding:10px 20px;font-weight:600;text-decoration:none"; e.appendChild(t); if (this.crea) e.appendChild(a); else if (b) { t.textContent = "Este proyecto recién brotó. Con cada pieza le crece una rama."; t.style.margin = "0"; } else { t.textContent += " Cuando te inviten a un proyecto, crece acá."; t.style.margin = "0"; } document.body.appendChild(e);
  }
  constructor() { try { this.hecha = localStorage.getItem(LLAVE) == "1"; } catch (e) { /* sale */ } }
  /**
   * LOS FORESTS DONDE UNO COLABORA: se llega volando desde el Planeta, pero sólo lo descubría quien tocaba «Planeta». Un botón lo dice hasta que se abre el Planeta; después, en ese navegador, no vuelve salvo que aparezca otro.
   */
  private de: any = null; private claveV = ""; /** qué ofrecer, o vacío */ vecinos = ""; /** abrir el Planeta */ volar: () => void = null;
  mirar(datos: any) {
    if (datos === this.de) return; this.de = datos; const V = (datos && !datos.cuenta && datos.otros || []).filter((x: any) => x && x.nombre && /\/forest\.json\?cuenta=\d+$/.test(x.datos)); this.claveV = V.map((x: any) => x.datos).sort().join(" "); let v = ""; try { v = localStorage.getItem(VISTOS) || ""; } catch (e) { /* sale */ }
    this.vecinos = !V.length || v == this.claveV ? "" : V.length == 1 ? "Ver también el " + V[0].nombre : "Ver los otros " + V.length + " Forests donde colaborás"; if (this.hecha) this.sacar();
  }
  vio() { if (!this.vecinos) return; this.vecinos = ""; try { localStorage.setItem(VISTOS, this.claveV); } catch (e) { /* sin guardar */ } if (this.hecha) this.sacar(); }
  private ofrecer(ver: boolean) {
    if (!ver || !this.vecinos) { this.sacar(); return; } if (this.e) return; const e = this.e = document.createElement("button"); e.id = "bosque3d-guia"; (e as any).type = "button"; e.textContent = this.vecinos; e.onclick = () => this.volar && this.volar();
    e.style.cssText = "position:fixed;left:50%;bottom:82px;transform:translateX(-50%);z-index:38;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);min-height:44px;border:0;border-radius:22px;padding:10px 20px;background:#7fe0d0;color:#04070b;font:600 15px/1.35 system-ui,sans-serif;text-align:center;text-wrap:balance;cursor:pointer"; document.body.appendChild(e);
  }
  /** `ver` = hay bosque a la vista y nada encima; `anduvo` = ya se movió por su cuenta */
  cuadro(ver: boolean, anduvo: boolean) {
    if (this.nuevo) { if (!ver) this.sacar(); else if (!this.e) this.invitar(); else this.e.style.bottom = this.alto + "px"; return; }
    if (this.hecha) { this.ofrecer(ver); return; } if (anduvo) { this.hecha = true; try { localStorage.setItem(LLAVE, "1"); } catch (e) { /* sin guardar */ } this.sacar(); return; }
    if (!ver) { this.sacar(); return; } if (this.e) return;
    const dedo = !!window.matchMedia && window.matchMedia("(pointer:coarse)").matches, e = this.e = document.createElement("div"); e.id = "bosque3d-guia"; e.setAttribute("role", "status");
    e.style.cssText = "position:fixed;left:50%;bottom:82px;transform:translateX(-50%);z-index:38;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);padding:10px 16px;border-radius:12px;background:rgba(11,21,27,.86);color:#eef9f6;font:400 15px/1.45 system-ui,sans-serif;text-align:center;text-wrap:balance;pointer-events:none";
    e.textContent = dedo ? "Arrastrá para mirar. Tocá el suelo para caminar y un árbol para acercarte." : "Arrastrá para mirar. Caminá con las flechas, W A S D o un clic en el suelo. Hacé clic en un árbol para acercarte."; document.body.appendChild(e);
  }
  /** sin proyectos todavía: la invitación queda siempre a la vista, con el botón para crear el primero */ nuevo = false; /** puede crear proyectos en esta cuenta */ crea = true; /** el único proyecto, si todavía no tiene piezas: se invita a crear la primera */ brote: any = null; /** a cuántos px del borde: arriba de la barra, si hay */ alto = 24;
  sacar() { if (this.e) { this.e.remove(); this.e = null; } }
}
