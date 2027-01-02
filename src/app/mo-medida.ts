/**
 * ¿Cuántos plugins de Partículas Fractales aguanta esta máquina? (FCA 26-dic-2026, #173: «que cada árbol sea su propio plugin de partículas fractales»)
 * Usa el plugin real de la obra Medida_Fractal. Cada número son milisegundos por cuadro con la placa obligada a terminar (se lee un pixel), así que no depende de la pantalla.
 * En un casco corre sola en un marco escondido, una vez por versión (`medirSola`), y se corta si la persona entra. Con `?medir=1` en la dirección, a mano.
 */
export function medir(consola: any, R: any): Promise<any> {
  const E: any[] = consola.m_EffectManager.m_Effects.filter((e: any) => e && e.GetName() == "particlesfractal"), gl = R.getContext(), px = new Uint8Array(4), sale: any = {}, CASOS: number[][] = []; for (const N of [64, 128]) for (const k of [1, 4, 8, 16]) CASOS.push([N, k]);
  const fin = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, vez = (n: number, f: () => void) => { fin(); const t = performance.now(); for (let i = 0; i < n; i++) f(); fin(); return (performance.now() - t) / n; };
  const tempo = consola.m_ConsoleState.tempo, respira = () => new Promise((s) => setTimeout(s, 60));
  return CASOS.reduce((p, [N, k]) => p.then(() => {
    const L = E.slice(0, k); for (const e of L) { e.gridN = () => N; e.Draw(tempo); for (let i = 0; i < 60; i++) e.step(); } const todo = () => { for (const e of L) { e.lastT = performance.now(); e.acc = 0; e.Draw(tempo); } }, calcula = () => { for (const e of L) e.step(); };
    vez(3, todo); const c = vez(24, calcula), d = vez(24, todo); sale[N + "x" + k] = [+c.toFixed(2), +d.toFixed(2)]; sale.motor = L[0].modo; return respira();
  }), Promise.resolve() as Promise<any>).then(() => sale);
}
/** mide recién cuando los dieciséis efectos cargaron: esperar un tiempo fijo fallaba en una máquina ocupada */
export function medirCuandoCargue(consola: () => any, R: any): Promise<any> {
  const listos = () => { const c = consola(), m = c && c.m_EffectManager, E: any[] = m ? m.m_Effects.filter((e: any) => e && e.GetName() == "particlesfractal") : []; return E.length >= 16 && E.every((e) => e.IsInitialized() && e.InletTempo && e.RM); };
  return new Promise((ya, no) => { let n = 0; const mira = () => { if (listos()) setTimeout(() => { try { medir(consola(), R).then(ya, no); } catch (e) { no(e); } }, 500); else if (++n > 120) no(new Error("los efectos no cargaron")); else setTimeout(mira, 250); }; setTimeout(mira, 2000); });
}
let marco: HTMLIFrameElement = null;
export function dejarDeMedir() { if (marco && marco.parentNode) marco.parentNode.removeChild(marco); marco = null; }
/** en el casco, mientras se ve el cartel de entrada */
export function medirSola(avisar: (t: string) => void) {
  const V = "mo_medida_1"; try { if (localStorage.getItem(V)) return; } catch (e) { return; }
  setTimeout(() => {
    const vr = (window as any).moSalidaVR; if (!vr || vr.sesion || marco) return; const f = marco = document.createElement("iframe"); f.setAttribute("aria-hidden", "true"); f.style.cssText = "position:fixed;left:-3000px;top:0;width:1280px;height:1280px;border:0;visibility:hidden";
    const oye = (e: MessageEvent) => { if (!marco || e.source != marco.contentWindow || !e.data || !e.data.moMedida) return; window.removeEventListener("message", oye); const m = e.data.moMedida; avisar("medida=" + Object.keys(m).map((k) => k + ":" + (m[k].join ? m[k].join("+") : m[k])).join(",")); try { localStorage.setItem(V, "1"); } catch (x) { /* se mide otra vez */ } dejarDeMedir(); };
    window.addEventListener("message", oye); f.src = new URL("index.html?role=player&medir=1&mol=molrepos/moldeoorg/Medida_Fractal/Medida_Fractal.mol", document.baseURI).href; document.body.appendChild(f); setTimeout(() => { if (marco == f) { avisar("medida=no-llego"); dejarDeMedir(); } }, 40000);
  }, 5000);
}
