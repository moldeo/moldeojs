import * as MO from "moldeojs";
import * as THREE from "three";
import { moCacheBust } from "../../app/mo-cache-bust";
import { moEnRama } from "../../app/mo-rama";
import { Faust } from "./sonido-faust";

/**
 * sonido — EL SONIDO BÁSICO DE MOLDEO (FCA 26-dic-2026): sólo con lo que ya trae el navegador (Web Audio). Para algo más musical, `faust:`.
 *
 *   fuente → filtro → eco → sala → paneo → volumen
 *
 * `fuente` (TEXT): seno · triangulo · sierra · cuadrada · ruido · rosa · microfono · o un archivo de la obra (mp3, ogg, wav)
 *   · `faust:cuerda` (cuerda pulsada: brillo, largo, cuerpo) · `faust:viento` (fuerza): sonidos hechos en Faust; `faust_1`, `faust_2` y `faust_3` (0 a 1) son sus controles.
 *   Una cuerda se pulsa con `ritmo`, o sola cuando `frecuencia` cambia más de medio tono. `ataque`, `caida` y `desafine` no la tocan.
 * `frecuencia` Hz de la onda (en un archivo o un ruido: velocidad, 220 = la original) · `desafine` cents entre las dos ondas que suenan juntas.
 * `filtro` (TEXT): no · pasabajos · pasaaltos · pasabanda, con `filtro_frecuencia` (Hz) y `filtro_resonancia`.
 * `eco` cuánto, `eco_tiempo` segundos, `eco_repite` (0 a .9) · `sala` cuánta reverberación · `paneo` −1 a 1 · `volumen` 0 a 1, multiplicado por `alpha`.
 * GENERATIVO: `ritmo` = notas por segundo (0 = suena continuo) sacadas de `escala` (TEXT: pentatonica · mayor · menor · tonos · cromatica) a partir de
 *   `frecuencia`, en `octavas`; `ataque` y `caida` en segundos; `azar` 0 = sube y baja en orden, 1 = al azar. La misma `semilla` da siempre lo mismo.
 * `onda` = opacidad del dibujo de lo que suena (0 = sólo sonido). Todo número es una función: puede moverse con el tiempo.
 *
 * Nada suena hasta el primer toque. Calla si la obra está en pausa, si el efecto se apaga o si vive cerrada en una rama del bosque.
 * El micrófono no va a los parlantes salvo `auriculares` 1 (si no, acopla); no se graba y no sale del navegador.
 */
const ONDA: any = { seno: "sine", triangulo: "triangle", sierra: "sawtooth", cuadrada: "square" };
const FILTRO: any = { pasabajos: "lowpass", pasaaltos: "highpass", pasabanda: "bandpass" };
const ESCALA: any = { pentatonica: [0, 3, 5, 7, 10], mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], tonos: [0, 2, 4, 6, 8, 10], cromatica: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
const NUM: [string, string, number, number][] = [["volumen", "0.4", 0, 1], ["frecuencia", "220", 8, 12000], ["desafine", "0", 0, 100], ["filtro_frecuencia", "1200", 20, 18000], ["filtro_resonancia", "1", .1, 25], ["eco", "0", 0, 1], ["eco_tiempo", "0.35", .02, 2], ["eco_repite", "0.4", 0, .9], ["sala", "0", 0, 1], ["paneo", "0", -1, 1], ["ritmo", "0", 0, 20], ["octavas", "2", 1, 5], ["ataque", "0.02", .003, 4], ["caida", "0.6", .02, 8], ["azar", "1", 0, 1], ["semilla", "1", 0, 1e9], ["auriculares", "0", 0, 1], ["onda", "1", 0, 1], ["faust_1", "0.5", 0, 1], ["faust_2", "0.5", 0, 1], ["faust_3", "0.3", 0, 1]];
const N = 1024;

export class moEffectSonido extends MO.moEffect {
  RM: MO.moRenderManager; estado = "esperando";   // esperando · sonando · callado · negado · error
  ctx: any = null; salida: any = null; notas = 0; ultima = 0;
  private x: any = {}; private de = ""; private src: any[] = []; private fa: Faust = null; private pulso = 0; private flujo: any = null; private el: any = null; private vez = 0; private cartel: any = null; private toco = false; private visto = 0; private reloj: any = null;
  private prox = 0; private paso = 0; private r = 1; private semilla = NaN; private muestra: Float32Array = null; private Scene: any = null; private cam: any = null; private linea: any = null;
  constructor() { super(); this.SetName("sonido"); }
  Init(callback?: any): boolean {
    this.RM = this.m_pResourceManager.GetRenderMan(); (window as any).moSonidos = ((window as any).moSonidos || []).concat([this]);
    this.reloj = setInterval(() => { if (this.ctx && performance.now() - this.visto > 400) this.callar(); }, 200);   // si nadie lo dibuja, no suena
    return this.PreInit((res) => { if (callback) callback(res); }) != false;
  }
  private has(n: string): boolean { const P = this.m_Config && this.m_Config.m_ParamsByName; return !!(P && P[n]); }
  private crudo(n: string, def: number): number { if (!this.has(n)) return def; try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? def : v; } catch (e) { return def; } }
  private txt(n: string, def: string): string { if (!this.has(n)) return def; try { const v = ("" + this.m_Config.Text(n)).trim(); return v && v != "default" ? v : def; } catch (e) { return def; } }
  private v: any = {};
  private leer() { for (const [n, d, a, b] of NUM) this.v[n] = Math.max(a, Math.min(b, this.crudo(n, Number(d)))); }

  // ---------------------------------------------------------------- el primer toque
  private pedir() {
    if (this.cartel || this.toco) return; const es = /^es/i.test(navigator.language || "es"), mic = this.txt("fuente", "seno") == "microfono", c = this.cartel = document.createElement("button"); c.className = "mo-sonido-activar";
    c.textContent = mic ? (es ? "Tocá para usar el micrófono" : "Tap to use the microphone") : (es ? "Tocá para activar el sonido" : "Tap to turn on the sound");
    c.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:50;background:rgba(11,21,27,.86);color:#eef9f6;border:0;border-radius:22px;padding:12px 18px;font:500 15px/1.2 system-ui,sans-serif;cursor:pointer";
    if (!document.querySelector(".mo-sonido-activar")) document.body.appendChild(c); for (const e of ["pointerup", "keydown"]) window.addEventListener(e, this.gesto);
  }
  private noPedir() { for (const e of ["pointerup", "keydown"]) window.removeEventListener(e, this.gesto); if (this.cartel) { this.cartel.remove(); this.cartel = null; } }
  private gesto = () => { this.noPedir(); this.toco = true; try { if (!this.ctx) this.armar(); if (this.ctx && this.ctx.resume) this.ctx.resume(); } catch (e) { this.falla("error", "" + e); } };
  private falla(e: string, t: string) { this.estado = e; console.warn("sonido: " + t); }

  // ---------------------------------------------------------------- la cadena
  private armar() {
    const W: any = window, A = W.AudioContext || W.webkitAudioContext; if (!A) { this.falla("error", "este navegador no tiene Web Audio"); return; }
    const c = this.ctx = new A(), x = this.x, g = (k = 0) => { const q = c.createGain(); q.gain.value = k; return q; };
    x.entra = g(1); x.filtro = c.createBiquadFilter(); x.seco = g(1); x.eco = c.createDelay(2.1); x.vuelve = g(); x.ecoG = g(); x.sala = c.createConvolver(); x.salaG = g(); x.pan = c.createStereoPanner ? c.createStereoPanner() : g(1); this.salida = g(); x.mide = c.createAnalyser(); x.mide.fftSize = N * 2; x.mide.smoothingTimeConstant = 0; x.parl = g(1);
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12;
    x.filtro.connect(x.seco); x.filtro.connect(x.eco); x.eco.connect(x.vuelve); x.vuelve.connect(x.eco); x.eco.connect(x.ecoG); x.seco.connect(x.pan); x.ecoG.connect(x.pan); x.seco.connect(x.sala); x.ecoG.connect(x.sala); x.sala.connect(x.salaG); x.salaG.connect(x.pan);
    x.pan.connect(this.salida); this.salida.connect(x.mide); this.salida.connect(x.parl); x.parl.connect(lim); lim.connect(c.destination);
    const n = Math.floor(c.sampleRate * 2), im = c.createBuffer(2, n, c.sampleRate); let s = 7; for (let k = 0; k < 2; k++) { const d = im.getChannelData(k); for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5 - 1) * Math.pow(1 - i / n, 3); } } x.sala.buffer = im;
    this.muestra = new Float32Array(N * 2); this.ruteo("");
  }
  /** con filtro «no» el sonido pasa entero (allpass) */
  private tipoF = "-";
  private ruteo(t: string) { const x = this.x; if (t == this.tipoF) return; this.tipoF = t; x.filtro.type = t || "allpass"; if (x.puente) return; x.entra.connect(x.filtro); x.puente = true; }

  private apagarFuente() { this.vez++; for (const s of this.src) { try { s.stop(); } catch (e) { /* no había empezado */ } s.disconnect(); } this.src = []; if (this.fa) { this.fa.fin(); this.fa = null; } if (this.flujo) { this.flujo.getTracks().forEach((t: any) => t.stop()); this.flujo = null; } if (this.el) { this.el.onerror = null; this.el.pause(); this.el.removeAttribute("src"); this.el = null; } if (this.x.toma) { this.x.toma.disconnect(); this.x.toma = null; } }
  private carpeta(): string { try { return (new URLSearchParams(window.location.search).get("mol") || "").replace(/[^\/]*$/, ""); } catch (e) { return ""; } }
  private ruido(rosa: boolean): any {
    const k = rosa ? "bufR" : "bufB", c = this.ctx; if (this.x[k]) return this.x[k]; const n = c.sampleRate * 4, b = this.x[k] = c.createBuffer(2, n, c.sampleRate); let s = 911;
    for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); let a = 0, e = 0, f = 0; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const w = s / 1073741823.5 - 1; if (!rosa) { d[i] = w * .5; continue; } a = .997 * a + .029 * w; e = .963 * e + .096 * w; f = .57 * f + .153 * w; d[i] = a + e + f + w * .05; } const m = 2048; for (let i = 0; i < m; i++) { const u = i / m; d[i] = d[i] * Math.sqrt(u) + d[n - m + i] * Math.sqrt(1 - u); } } return b;
  }
  /** una voz de la fuente elegida, conectada a `a`. Continua si no se le pone fin */
  private voz(f: string, hz: number, a: any): any[] {
    const c = this.ctx, L: any[] = []; if (ONDA[f]) for (const k of [-1, 1]) { const o = c.createOscillator(); o.type = ONDA[f]; o.frequency.value = hz; o.detune.value = k * this.v.desafine / 2; o.connect(a); o.start(); L.push(o); }
    else { const o = c.createBufferSource(); o.buffer = this.ruido(f == "rosa"); o.loop = true; o.loopEnd = o.buffer.duration - 2048 / c.sampleRate; o.playbackRate.value = hz / 220; o.connect(a); o.start(0, (this.notas * .37) % 3); L.push(o); } return L;
  }
  private ponerFuente(f: string, rit: boolean) {
    const k = f + (rit ? " r" : ""); if (k == this.de) return; this.de = k; this.apagarFuente(); const c = this.ctx, x = this.x, vez = this.vez, hecha = ONDA[f] || f == "ruido" || f == "rosa"; this.prox = 0; this.estado = "sonando"; if (hecha && rit) return;
    x.toma = c.createGain(); x.toma.gain.value = ONDA[f] ? .5 : 1; x.toma.connect(x.entra); if (hecha) { this.src = this.voz(f, this.v.frecuencia, x.toma); return; }
    if (/^faust:/.test(f)) { this.estado = "esperando"; Faust.cargar(c, f.slice(6)).then((F) => { if (vez != this.vez) { F.fin(); return; } this.fa = F; this.pulso = 0; F.nodo.connect(x.toma); this.estado = "sonando"; }).catch((e: any) => { if (vez == this.vez) this.falla("error", "" + (e && e.message || e)); }); return; }
    if (f == "microfono") {
      const m: any = navigator.mediaDevices; if (!m || !m.getUserMedia) { this.falla("error", "sin acceso al micrófono (hace falta https)"); return; } this.estado = "esperando";
      m.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then((s: any) => { if (vez != this.vez) { s.getTracks().forEach((t: any) => t.stop()); return; } this.flujo = s; c.createMediaStreamSource(s).connect(x.toma); this.estado = "sonando"; }).catch((e: any) => { if (vez == this.vez) this.falla("negado", "sin micrófono: " + e); }); return;
    }
    const a = this.el = document.createElement("audio"); a.crossOrigin = "anonymous"; a.loop = true; a.onerror = () => { if (vez == this.vez) this.falla("error", "no pude abrir " + f); }; a.src = moCacheBust(/^(https?:)?\//.test(f) ? f : this.carpeta() + f); c.createMediaElementSource(a).connect(x.toma); const q = a.play(); if (q && q.catch) q.catch(() => 0);
  }
  private al(): number { return (this.r = (this.r * 16807) % 2147483647) / 2147483647; }
  private nota(f: string, t: number) {
    const v = this.v, E = ESCALA[this.txt("escala", "pentatonica")] || ESCALA.pentatonica, n = Math.max(1, Math.round(E.length * v.octavas)), ida = Math.max(1, 2 * n - 2), p = this.paso++ % ida, g = this.al() < v.azar ? Math.floor(this.al() * n) : p < n ? p : ida - p;
    const hz = v.frecuencia * Math.pow(2, (E[g % E.length] + 12 * Math.floor(g / E.length)) / 12); if (this.fa) { this.fa.nota(hz, t); this.notas++; this.ultima = hz; return; } const c = this.ctx, q = c.createGain(), fin = t + v.ataque + v.caida, k = ONDA[f] ? .5 : 1;
    q.gain.setValueAtTime(.0001, t); q.gain.exponentialRampToValueAtTime(k, t + v.ataque); q.gain.exponentialRampToValueAtTime(.0001, fin); q.connect(this.x.entra); const L = this.voz(f, hz, q); L[0].onended = () => q.disconnect(); for (const o of L) o.stop(fin + .03); this.notas++; this.ultima = hz;
  }
  private callar() { if (this.estado == "sonando") this.estado = "callado"; if (this.salida) this.salida.gain.setTargetAtTime(0, this.ctx.currentTime, .06); if (this.el && !this.el.paused) this.el.pause(); if (this.flujo) { this.apagarFuente(); this.de = ""; } }
  /** nivel 0..1 de lo que suena, para que otro lo use */
  nivel(): number { if (!this.ctx) return 0; let s = 0; for (const q of Array.from(this.muestra)) s += q * q; return Math.min(1, Math.sqrt(s / (N * 2)) * 3); }

  private sonar() {
    if (moEnRama() || (MO as any).moIsTimerPaused() || (MO as any).moIsTimerStopped()) { this.callar(); return; } if (!this.toco) { this.pedir(); return; } if (!this.ctx) return;
    const v = this.v, x = this.x, ya = this.ctx.currentTime, f = this.txt("fuente", "seno"), hecha = ONDA[f] || f == "ruido" || f == "rosa", po = (p: any, q: number, t = .03) => p.setTargetAtTime(q, ya, t); if (this.estado == "callado") this.estado = "sonando"; this.ponerFuente(f, v.ritmo > 0); if (this.el && this.el.paused && this.estado == "sonando") { const q = this.el.play(); if (q && q.catch) q.catch(() => 0); }
    const fi = FILTRO[this.txt("filtro", "no")] || ""; this.ruteo(fi); po(x.filtro.frequency, Math.min(v.filtro_frecuencia, this.ctx.sampleRate / 2.1)); po(x.filtro.Q, fi ? v.filtro_resonancia : .1); po(x.ecoG.gain, v.eco); po(x.vuelve.gain, v.eco_repite); po(x.eco.delayTime, v.eco_tiempo, .1); po(x.salaG.gain, v.sala); if (x.pan.pan) po(x.pan.pan, v.paneo);
    for (const s of this.src) { if (s.frequency) { po(s.frequency, v.frecuencia); s.detune.setTargetAtTime((s == this.src[0] ? -1 : 1) * v.desafine / 2, ya, .03); } else if (s.playbackRate) po(s.playbackRate, v.frecuencia / 220); } if (this.el) this.el.playbackRate = Math.max(.25, Math.min(4, v.frecuencia / 220));
    if (this.fa) { this.fa.poner([v.faust_1, v.faust_2, v.faust_3]); if (!v.ritmo && Math.abs(Math.log(v.frecuencia / (this.pulso || 1))) > .029) { this.pulso = v.frecuencia; this.fa.nota(v.frecuencia, ya); } }
    if ((hecha || this.fa) && v.ritmo > 0) { if (v.semilla !== this.semilla) { this.semilla = v.semilla; this.r = 1 + Math.abs(Math.round(v.semilla * 7919)) % 2147483000; this.al(); this.paso = 0; } if (!this.prox || this.prox < ya - .5) this.prox = ya + .02; for (let i = 0; i < 8 && this.prox < ya + .06; i++) { this.nota(f, Math.max(ya, this.prox)); this.prox += 1 / v.ritmo; } }
    x.parl.gain.value = f == "microfono" && v.auriculares < .5 ? 0 : 1; po(this.salida.gain, v.volumen * Math.max(0, Math.min(1, this.crudo("alpha", 1))), .05); x.mide.getFloatTimeDomainData(this.muestra);
  }

  // ---------------------------------------------------------------- la onda
  private dibujar() {
    const o = this.v.onda * Math.max(0, Math.min(1, this.crudo("alpha", 1))); if (!o || !this.muestra) return;
    if (!this.linea) { this.Scene = new MO.moSceneNode(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); this.linea = new THREE.Line(g, new THREE.LineBasicMaterial({ transparent: true, depthTest: false, depthWrite: false })); this.linea.frustumCulled = false; this.Scene.add(this.linea); }
    const m = this.muestra, p = this.linea.geometry.attributes.position; let i0 = 0; for (let i = 1; i < N; i++) if (m[i - 1] < 0 && m[i] >= 0) { i0 = i; break; }   // arranca siempre en el mismo punto de la onda: no baila
    for (let i = 0; i < N; i++) p.setXYZ(i, i / (N - 1) * 2 - 1, Math.max(-1, Math.min(1, m[i0 + i] * 1.6)), 0); p.needsUpdate = true;
    let c: any = null; try { c = this.m_Config.EvalColor("color"); } catch (e) { /* blanco */ } this.linea.material.color.setRGB(c ? c.r : 1, c ? c.g : 1, c ? c.b : 1); this.linea.material.opacity = o; this.RM.Render(this.Scene, this.cam);
  }
  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate); if (this.RM == undefined) { this.EndDraw(); return; } this.visto = performance.now(); this.leer();
    try { this.sonar(); } catch (e) { if (this.estado != "error") this.falla("error", "" + e); } this.dibujar(); this.EndDraw();
  }
  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }
  Finish(): boolean { clearInterval(this.reloj); this.noPedir(); if (this.ctx) { this.apagarFuente(); this.ctx.close(); this.ctx = null; } return super.Finish(); }
  GetDefinition(d?: MO.moConfigDefinition): MO.moConfigDefinition {
    d = super.GetDefinition(d); let i = 7; d.Add("blending", MO.moParamType.MO_PARAM_BLENDING, i++, new MO.moValue("0", "NUM"));
    for (const q of NUM) d.Add(q[0], MO.moParamType.MO_PARAM_FUNCTION, i++, new MO.moValue(q[1], "FUNCTION"));
    for (const [n, v] of [["fuente", "seno"], ["filtro", "no"], ["escala", "pentatonica"]]) d.Add(n, MO.moParamType.MO_PARAM_TEXT, i++, new MO.moValue(v, "TXT"));
    return this.m_Config.GetConfigDefinition();
  }
}
