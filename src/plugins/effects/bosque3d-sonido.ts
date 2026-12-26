/**
 * EL SONIDO DEL BOSQUE en el casco (FCA 26-dic-2026: «una mezcla de viento y sonidos de pájaros y de bosque, de fondo»).
 * Se hace acá, con Web Audio: no hay archivos ni grabaciones de nadie.
 *  - VIENTO: ruido filtrado que sube y baja con la MISMA ráfaga que dobla los árboles (`viento`). HOJAS: el mismo soplo, agudo, más fuerte cerca de un árbol.
 *  - PÁJAROS: pocos y espaciados, cada uno en la copa de un árbol. El canto sale de la semilla del árbol: el mismo árbol canta siempre igual.
 *  - ZUMBIDO: la abeja o el colibrí más cercano, muy bajo, sólo de cerca.
 * `sonido` = cuánto (0 = nada, 1 = de fondo). Calla mientras se graba y baja mientras se escucha un texto.
 */
const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const LLAVE = "mo_bosque_sonido";

export class Sonido {
  prendido = true; ctx: any = null; salida: any = null; private v: any = {}; private aves: any[] = []; private prox = 0; private clave = ""; private fallo = false; private r = azar(911); cantos = 0;
  constructor() { try { this.prendido = localStorage.getItem(LLAVE) != "0"; } catch (e) { /* prendido */ } }
  cambiar() { this.prendido = !this.prendido; try { localStorage.setItem(LLAVE, this.prendido ? "1" : "0"); } catch (e) { /* sin guardar */ } }

  private armar() {
    const W: any = window, A = W.AudioContext || W.webkitAudioContext; if (!A) { this.fallo = true; return; } const x = this.ctx = new A({ latencyHint: "playback" }), v = this.v, r = this.r;
    const comp = x.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 5; comp.connect(x.destination); this.salida = x.createGain(); this.salida.gain.value = 0; this.salida.connect(comp);
    // eco corto de bosque: la cola se apaga y pierde agudos
    const n = Math.floor(x.sampleRate * 1.3), im = x.createBuffer(2, n, x.sampleRate); for (let c = 0; c < 2; c++) { const d = im.getChannelData(c); let b = 0; for (let i = 0; i < n; i++) { const u = i / n; b += ((r() * 2 - 1) - b) * (1 - .8 * u); d[i] = b * Math.pow(1 - u, 3.2); } }
    v.eco = x.createConvolver(); v.eco.buffer = im; const ge = x.createGain(); ge.gain.value = .35; v.eco.connect(ge); ge.connect(this.salida);
    // ruido rosa, 6 s, con las puntas fundidas para que la vuelta no se note
    const m = Math.floor(x.sampleRate * 6), f = Math.floor(x.sampleRate * .5), ro = x.createBuffer(2, m, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ro.getChannelData(c), t = new Float32Array(m + f); let a = 0, b = 0, e = 0; for (let i = 0; i < m + f; i++) { const w = r() * 2 - 1; a = .997 * a + .029 * w; b = .963 * b + .096 * w; e = .57 * e + .153 * w; t[i] = (a + b + e + w * .05) * .6; } for (let i = 0; i < m; i++) d[i] = i < f ? t[i] * Math.sqrt(i / f) + t[m + i] * Math.sqrt(1 - i / f) : t[i]; }
    const fuente = (vel: number) => { const s = x.createBufferSource(); s.buffer = ro; s.loop = true; s.playbackRate.value = vel; s.start(0, r() * 5); return s; }, filtro = (tipo: string, fr: number, q: number) => { const g = x.createBiquadFilter(); g.type = tipo; g.frequency.value = fr; g.Q.value = q; return g; };
    v.vf = filtro("lowpass", 420, .6); v.vg = x.createGain(); v.vg.gain.value = 0; const bajo = filtro("highpass", 140, .5); fuente(.8).connect(bajo); bajo.connect(v.vf); v.vf.connect(v.vg);   // lo grave de más no se oye en un casco y tapa lo demás v.vg.connect(this.salida);
    v.sf = filtro("bandpass", 620, 3.5); v.sg = x.createGain(); v.sg.gain.value = 0; fuente(1).connect(v.sf); v.sf.connect(v.sg); v.sg.connect(this.salida);   // el silbido leve de la ráfaga
    const h1 = filtro("highpass", 2600, .4), h2 = filtro("lowpass", 7200, .4); v.hg = x.createGain(); v.hg.gain.value = 0; fuente(1.1).connect(h1); h1.connect(h2); h2.connect(v.hg); v.hg.connect(this.salida);
    v.zo = x.createOscillator(); v.zo.type = "sawtooth"; v.zo.frequency.value = 190; const zf = filtro("lowpass", 620, .8); v.zg = x.createGain(); v.zg.gain.value = 0; v.zp = this.lugar(1); v.zo.connect(zf); zf.connect(v.zg); v.zg.connect(v.zp); v.zp.connect(this.salida); v.zo.start();
  }
  private lugar(cerca: number): any { const p = this.ctx.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = cerca; p.rolloffFactor = .8; return p; }
  private poner(p: any, x: number, y: number, z: number) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }

  /** un canto: notas de seno con glissando. `a.canto` lo fija la semilla del árbol */
  private cantar(a: any) {
    const x = this.ctx, c = a.canto, t0 = x.currentTime + .05; let t = t0; this.cantos++;
    for (let i = 0; i < c.n; i++) {
      const o = x.createOscillator(), g = x.createGain(), f = c.f * Math.pow(2, c.paso * i / 12) * (1 + .012 * (this.r() - .5)), d = c.d, k = c.vol * (i ? 1 : .7); o.type = "sine"; o.frequency.setValueAtTime(f * c.sube, t); o.frequency.exponentialRampToValueAtTime(f, t + d * .35); o.frequency.exponentialRampToValueAtTime(f * c.baja, t + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(k, t + Math.min(.03, d * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(a.p); g.connect(a.e); o.start(t); o.stop(t + d + .02); t += d + c.pausa * (c.acelera ? 1 - .6 * i / c.n : 1);
    }
  }
  /** un pájaro por árbol, hasta 6 */
  private anidar(T: any[]) {
    const k = T.map((o) => o.d.semilla + ":" + o.x.toFixed(1)).join(); if (k == this.clave) return; this.clave = k; for (const a of this.aves) { a.p.disconnect(); a.e.disconnect(); }
    this.aves = T.slice(0, 6).map((o) => {
      const q = azar(1 + Math.abs(Math.round(o.d.semilla * 7919)) % 2147483000); q(); const tipo = Math.floor(q() * 4), p = this.lugar(3), e = this.ctx.createGain(); p.connect(this.salida); e.gain.value = .5; e.connect(this.v.eco); this.poner(p, o.x, o.y + o.A.alto * .9, o.z);
      const f = 1900 + 1700 * q(), canto = [{ n: 2 + Math.floor(q() * 2), f, paso: -3 - Math.floor(q() * 3), d: .34, pausa: .09, sube: .92, baja: .97 }, { n: 7 + Math.floor(q() * 5), f: f * 1.25, paso: .25, d: .055, pausa: .05, sube: 1.12, baja: .9, acelera: true }, { n: 4, f: f * 1.1, paso: 2, d: .12, pausa: .10, sube: .85, baja: 1.12 }, { n: 1 + Math.floor(q() * 2), f: f * .8, paso: 5, d: .6, pausa: .25, sube: 1.0, baja: 1.16 }][tipo];
      return { p, e, canto: Object.assign({ vol: .085, acelera: false }, canto) };
    });
  }
  /** cada cuadro en el casco. `estado`: "graba" calla, "lee" baja */
  cuadro(B: any, animales: any[], estado: string) {
    if (this.fallo) return; const cuanto = Math.max(0, Math.min(2, B.num("sonido", 1))); if (!this.ctx) { if (!this.prendido || !cuanto) return; try { this.armar(); } catch (e) { this.fallo = true; console.error("bosque sonido:", e); return; } if (this.fallo) return; }
    const x = this.ctx, v = this.v, ya = x.currentTime, meta = this.prendido && estado != "graba" ? cuanto * (estado == "lee" ? .55 : 2.4) : 0; if (x.state == "suspended" && meta) x.resume().catch(() => 0); this.salida.gain.setTargetAtTime(meta, ya, estado == "graba" ? .04 : .5); if (!meta) { this.prox = 0; return; }
    const c = B.cam, p = c.position, m = c.matrixWorld.elements, L = x.listener; if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = -m[8]; L.forwardY.value = -m[9]; L.forwardZ.value = -m[10]; L.upX.value = m[4]; L.upY.value = m[5]; L.upZ.value = m[6]; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6]); }
    // la misma ráfaga que dobla los árboles, donde está parada la persona
    const t = B.un.t.value, w = Math.max(0, Math.min(2, B.num("viento", .35))), f = (p.x * .8 + p.z * .6) * .22, s = Math.max(0, .55 + .45 * Math.sin(t * .55 - f) + .25 * Math.sin(t * 1.9 - f * 2)) / 1.25, k = Math.sqrt(w), d = Math.sqrt(Math.min.apply(null, B.T.map((o: any) => (o.x - p.x) * (o.x - p.x) + (o.z - p.z) * (o.z - p.z)).concat([400])));
    v.vg.gain.setTargetAtTime(k * (.28 + .80 * s), ya, .25); v.vf.frequency.setTargetAtTime(260 + 620 * s * k, ya, .3); v.sg.gain.setTargetAtTime(k * .24 * s * s, ya, .3); v.sf.frequency.setTargetAtTime(480 + 320 * s, ya, .5); v.hg.gain.setTargetAtTime(k * (.05 + .42 * s * s) / (1 + d * .22), ya, .2);
    this.anidar(B.T); if (this.aves.length) { if (!this.prox) this.prox = ya + 1.5; else if (ya > this.prox) { this.cantar(this.aves[Math.floor(this.r() * this.aves.length)]); this.prox = ya + 2.2 + 6.5 * this.r(); } }
    let z: any = null, zd = 3.2; for (const a of animales) if (a.e != "mariposa") { const l = a.o.position.distanceTo(p); if (l < zd) { zd = l; z = a; } } if (z) { this.poner(v.zp, z.o.position.x, z.o.position.y, z.o.position.z); v.zo.frequency.setTargetAtTime(z.e == "abeja" ? 172 + 34 * z.ve : 78, ya, .08); } v.zg.gain.setTargetAtTime(z ? .016 * (1 - zd / 3.2) : 0, ya, .15);
  }
  /** al salir del casco */
  callar() { if (this.ctx && this.ctx.state == "running") { this.salida.gain.setTargetAtTime(0, this.ctx.currentTime, .05); const x = this.ctx; setTimeout(() => x.suspend().catch(() => 0), 300); } this.prox = 0; }
}
