import { Faust } from "./sonido-faust";

/**
 * EL SONIDO DEL BOSQUE en el casco (FCA 26-dic-2026: «una mezcla de viento y sonidos de pájaros y de bosque, de fondo»).
 * Se hace acá, con Web Audio: no hay archivos ni grabaciones de nadie.
 *  - VIENTO: ruido filtrado que sube y baja con la MISMA ráfaga que dobla los árboles (`viento`). HOJAS: el mismo soplo, agudo, más fuerte cerca de un árbol.
 *  - PÁJAROS: pocos y espaciados, cada uno en la copa de un árbol. El canto sale de la semilla del árbol: el mismo árbol canta siempre igual.
 *  - GRILLOS (`sonido_grillos`): de noche, tres, cada uno al pie de un árbol. Como los de verdad, el que tiene a alguien cerca se calla. Los pájaros, de noche, casi no cantan.
 *  - ZUMBIDO: la abeja o el colibrí más cercano, muy bajo, sólo de cerca.
 *  - ARMONÍA: cada árbol es una nota; suena cuando le llega la ráfaga. No hay melodía escrita.
 *  - CUERDA (`sonido_cuerda`): la ráfaga pulsa la cuerda de cada árbol, hecha en Faust (`cuerdas.dsp`: una salida por árbol). Es la única parte que baja un archivo (unos KB).
 * Parámetros: `sonido_tono` (octavas que corre el filtro del viento), `sonido_pajaros`, `sonido_eco`, `sonido_armonia`.
 * `sonido` = cuánto (0 = nada, 1 = de fondo). Calla mientras se graba y baja mientras se escucha un texto.
 */
const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const LLAVE = "mo_bosque_sonido";

export class Sonido {
  prendido = true; ctx: any = null; salida: any = null; private v: any = {}; private aves: any[] = []; private prox = 0; private clave = ""; private fallo = false; pulsadas = 0; private fa: Faust = null; private pideFa = 0; private rej: any = null; private r = azar(911); cantos = 0;
  constructor() { try { this.prendido = localStorage.getItem(LLAVE) != "0"; } catch (e) { /* prendido */ } }
  cambiar() { this.prendido = !this.prendido; try { localStorage.setItem(LLAVE, this.prendido ? "1" : "0"); } catch (e) { /* sin guardar */ } }

  /** el eco y el ruido se fabrican antes, de a pedacitos: juntos eran 70 ms en el cuadro en que uno entra. Mientras tanto no suena nada, y al empezar el volumen sube desde cero */
  private ecos: Float32Array[] = []; private rosa: Float32Array[] = []; private hace: any = null;
  private *fabricar(): any {
    const R = 48000, r = this.r, n = Math.floor(R * 1.3), m = R * 6, f = R / 2, TANDA = 4000;
    for (let c = 0; c < 2; c++) { const d = new Float32Array(n); let b = 0; for (let i = 0; i < n; i++) { const u = i / n; b += ((r() * 2 - 1) - b) * (1 - .8 * u); d[i] = b * Math.pow(1 - u, 3.2); if (i % TANDA == 0) yield; } this.ecos.push(d); }
    // ruido rosa, 6 s, con las puntas fundidas para que la vuelta no se note
    for (let c = 0; c < 2; c++) { const t = new Float32Array(m + f); let a = 0, b = 0, e = 0; for (let i = 0; i < m + f; i++) { const w = r() * 2 - 1; a = .997 * a + .029 * w; b = .963 * b + .096 * w; e = .57 * e + .153 * w; t[i] = (a + b + e + w * .05) * .6; if (i % TANDA == 0) yield; } for (let i = 0; i < f; i++) t[i] = t[i] * Math.sqrt(i / f) + t[m + i] * Math.sqrt(1 - i / f); this.rosa.push(t.subarray(0, m)); yield; }
  }
  /** un pedacito, hasta `ms`. Devuelve si ya está todo */
  private fabrica(ms: number): boolean { if (!this.hace) this.hace = this.fabricar(); const t = performance.now(); do { if (this.hace.next().done) return true; } while (performance.now() - t < ms); return false; }
  private armar() {
    const W: any = window, A = W.AudioContext || W.webkitAudioContext; if (!A) { this.fallo = true; return; } const x = this.ctx = new A({ latencyHint: "playback" }), v = this.v, r = this.r;
    const comp = x.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 5; comp.connect(x.destination); this.salida = x.createGain(); this.salida.gain.value = 0; this.salida.connect(comp);
    // eco corto de bosque: la cola se apaga y pierde agudos
    const pasa = (L: Float32Array[]) => { const b = x.createBuffer(2, L[0].length, x.sampleRate); L.forEach((d, c) => b.getChannelData(c).set(d)); return b; }, im = pasa(this.ecos), ro = pasa(this.rosa); this.ecos = this.rosa = null;
    v.eco = x.createConvolver(); v.eco.buffer = im; v.ge = x.createGain(); v.ge.gain.value = .35; v.eco.connect(v.ge); v.ge.connect(this.salida);
    v.ag = x.createGain(); v.ag.gain.value = 0; v.af = x.createBiquadFilter(); v.af.type = "lowpass"; v.af.frequency.value = 900; v.af.Q.value = 1; v.cg = x.createGain(); v.cg.gain.value = 0; v.cg.connect(this.salida); v.cg.connect(v.eco); v.ag.connect(v.af); v.af.connect(this.salida); v.af.connect(v.eco);
    const fuente = (vel: number) => { const s = x.createBufferSource(); s.buffer = ro; s.loop = true; s.playbackRate.value = vel; s.start(0, r() * 5); return s; }, filtro = (tipo: string, fr: number, q: number) => { const g = x.createBiquadFilter(); g.type = tipo; g.frequency.value = fr; g.Q.value = q; return g; };
    v.vf = filtro("lowpass", 420, .6); v.vg = x.createGain(); v.vg.gain.value = 0; const bajo = v.vb = filtro("highpass", 140, .5); fuente(.8).connect(bajo); bajo.connect(v.vf); v.vf.connect(v.vg); v.vg.connect(this.salida); /* pasaaltos: lo grave de más no se oye en un casco y tapa lo demás */
    v.sf = filtro("bandpass", 620, 3.5); v.sg = x.createGain(); v.sg.gain.value = 0; fuente(1).connect(v.sf); v.sf.connect(v.sg); v.sg.connect(this.salida);   // el silbido leve de la ráfaga
    const h1 = filtro("highpass", 2600, .4), h2 = filtro("lowpass", 7200, .4); v.hg = x.createGain(); v.hg.gain.value = 0; fuente(1.1).connect(h1); h1.connect(h2); h2.connect(v.hg); v.hg.connect(this.salida);
    v.zo = x.createOscillator(); v.zo.type = "sawtooth"; v.zo.frequency.value = 190; const zf = filtro("lowpass", 620, .8); v.zg = x.createGain(); v.zg.gain.value = 0; v.zp = this.lugar(1); v.zo.connect(zf); zf.connect(v.zg); v.zg.connect(v.zp); v.zp.connect(this.salida); v.zo.start();
  }
  private lugar(cerca: number): any { const p = this.ctx.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = cerca; p.rolloffFactor = .8; return p; }
  private poner(p: any, x: number, y: number, z: number) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }

  /** tres grillos: cada cri-cri son cuatro golpecitos de una nota muy aguda (4 a 5 kHz). Un pedacito de sonido que se repite; cada uno a su velocidad, así nunca quedan a la par */
  grillos: any[] = [];
  private grillar(B: any, n: number, pj: number, ya: number) {
    const x = this.ctx, L = this.grillos; if (!L.length) { if (n * pj < .05 || !B.T.length || B.porPlantar.length) return;
      for (let i = 0; i < 3; i++) { const R = x.sampleRate, D = [.62, .78, .54][i], f = [4350, 4080, 4720][i], b = x.createBuffer(1, Math.round(R * D), R), d = b.getChannelData(0); for (let k = 0; k < 4; k++) { const a = Math.round(R * (.02 + k * .034)), m = Math.round(R * .019); for (let j = 0; j < m; j++) { const u = j / m, w = 6.2831853 * f * (1 - .03 * u) * j / R; d[a + j] = Math.sin(3.14159 * u) * (.5 + .17 * k) * (Math.sin(w) + .12 * Math.sin(2 * w)); } }
        const s = x.createBufferSource(), g = x.createGain(), p = this.lugar(3); s.buffer = b; s.loop = true; s.playbackRate.value = 1 - .03 * i; g.gain.value = 0; s.connect(g); g.connect(p); p.connect(this.salida); p.connect(this.v.eco); s.start(0, D * i / 3); L.push({ g, p, x: 1e9, z: 0, calla: 0 }); } }
    const q = B.cam.position; L.forEach((a, i) => { const o = B.T[(i * 2 + 1) % (B.T.length || 1)]; if (o) { const X = o.x + Math.cos(i * 2.1) * 2.2, Z = o.z + Math.sin(i * 2.1) * 2.2; if (X != a.x || Z != a.z) { a.x = X; a.z = Z; this.poner(a.p, X, B.alto(X, Z) + .1, Z); } }
      if (Math.hypot(q.x - a.x, q.z - a.z) < 2.5) a.calla = ya + 4; const si = ya > a.calla; a.g.gain.setTargetAtTime(si ? .05 * n * pj : 0, ya, si ? 1.2 : .05); });
  }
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
    const k = T.map((o) => o.d.semilla + ":" + o.x.toFixed(1)).join(); if (k == this.clave) return; this.clave = k; for (const a of this.aves) { a.p.disconnect(); a.e.disconnect(); if (a.pc) a.pc.disconnect(); if (a.o) { a.o.stop(); a.o2.stop(); a.g.disconnect(); } }
    this.aves = []; this.porAnidar = T.slice(0, 6);
  }
  private porAnidar: any[] = [];
  /** de a un árbol por cuadro: los seis juntos se notaban al entrar a la nave */
  private nido() {
    const o = this.porAnidar.shift(); if (!o) return; this.aves.push(((): any => {
      const q = azar(1 + Math.abs(Math.round(o.d.semilla * 7919)) % 2147483000); q(); const tipo = Math.floor(q() * 4), p = this.lugar(3), e = this.ctx.createGain(); p.connect(this.salida); e.gain.value = .5; e.connect(this.v.eco); this.poner(p, o.x, o.y + o.A.alto * .9, o.z);
      const f = 1900 + 1700 * q(), canto = [{ n: 2 + Math.floor(q() * 2), f, paso: -3 - Math.floor(q() * 3), d: .34, pausa: .09, sube: .92, baja: .97 }, { n: 7 + Math.floor(q() * 5), f: f * 1.25, paso: .25, d: .055, pausa: .05, sube: 1.12, baja: .9, acelera: true }, { n: 4, f: f * 1.1, paso: 2, d: .12, pausa: .10, sube: .85, baja: 1.12 }, { n: 1 + Math.floor(q() * 2), f: f * .8, paso: 5, d: .6, pausa: .25, sube: 1.0, baja: 1.16 }][tipo];
      // ARMONÍA: cada árbol es una nota de una escala de cinco (nunca chocan). Árbol alto = nota grave. Dos ondas apenas corridas = un sonido que respira
      const al = Math.max(0, Math.min(1, (o.A.alto - 1.5) / 9)), gr = Math.round((1 - al) * 9), nota = 98 * Math.pow(2, ([0, 3, 5, 7, 10][gr % 5] + 12 * Math.floor(gr / 5)) / 12), x = this.ctx, g = x.createGain(), ond = (k: number) => { const w = x.createOscillator(); w.type = "triangle"; w.frequency.value = nota * k; w.connect(g); w.start(); return w; };
      g.gain.value = 0; const pa = this.lugar(4); this.poner(pa, o.x, o.y + o.A.alto * .5, o.z); g.connect(pa); pa.connect(this.v.ag); const pc = this.lugar(3); this.poner(pc, o.x, o.y + o.A.alto * .45, o.z); pc.connect(this.v.cg);
      return { p, e, g, pc, l: 0, o: ond(1), o2: ond(1.0035), nota, x: o.x, z: o.z, canto: Object.assign({ vol: .12, acelera: false }, canto) };
    })()); if (!this.porAnidar.length) this.enchufar();
  }
  private enchufar() { if (!this.rej) return; try { this.rej.disconnect(); } catch (e) { /* todavía suelto */ } this.aves.forEach((a, i) => this.rej.connect(a.pc, i)); }
  /** cada cuadro en el casco. `estado`: "graba" calla, "lee" baja */
  cuadro(B: any, animales: any[], estado: string) {
    if (this.fallo) return; const cuanto = Math.max(0, Math.min(2, B.num("sonido", 1))); if (!this.ctx) { if (!this.prendido || !cuanto) return; try { if (!this.fabrica(2.5)) return; this.armar(); } catch (e) { this.fallo = true; console.error("bosque sonido:", e); return; } return; }   // lo que sigue, en el cuadro que viene
    const x = this.ctx, v = this.v, ya = x.currentTime, meta = this.prendido && estado != "graba" ? cuanto * (estado == "lee" ? .35 : 1.6) : 0; if (x.state == "suspended" && meta) x.resume().catch(() => 0); this.salida.gain.setTargetAtTime(meta, ya, estado == "graba" ? .04 : .5); if (!meta) { this.prox = 0; return; }
    const c = B.cam, p = c.position, m = c.matrixWorld.elements, L = x.listener; if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = -m[8]; L.forwardY.value = -m[9]; L.forwardZ.value = -m[10]; L.upX.value = m[4]; L.upY.value = m[5]; L.upZ.value = m[6]; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6]); }
    // la misma ráfaga que dobla los árboles, donde está parada la persona
    const t = B.un.t.value, w = Math.max(0, Math.min(2, B.num("viento", .35))), f = (p.x * .8 + p.z * .6) * .22, s = Math.max(0, .55 + .45 * Math.sin(t * .55 - f) + .25 * Math.sin(t * 1.9 - f * 2)) / 1.25, k = Math.sqrt(w), d = Math.sqrt(Math.min.apply(null, B.T.map((o: any) => (o.x - p.x) * (o.x - p.x) + (o.z - p.z) * (o.z - p.z)).concat([400])));
    const pr = (n: string, de: number, a: number, b: number) => Math.max(a, Math.min(b, B.num(n, de))), tono = Math.pow(2, pr("sonido_tono", 0, -2, 2)), noc = B.noche || 0, pj = pr("sonido_pajaros", 1, 0, 4) * (1 - .9 * noc), ar = pr("sonido_armonia", .4, 0, 1);
    v.ge.gain.setTargetAtTime(.35 * pr("sonido_eco", 1, 0, 3), ya, .2); v.ag.gain.setTargetAtTime(ar * .16, ya, .4); v.af.frequency.setTargetAtTime((500 + 1500 * s) * tono, ya, .5);
    const cu = pr("sonido_cuerda", .5, 0, 1); v.cg.gain.setTargetAtTime(cu * 1.7, ya, .2); if (cu && !this.pideFa) { this.pideFa = 1; Faust.cargar(x, "cuerdas", true).then((F) => { this.fa = F; this.rej = x.createChannelSplitter(6); F.nodo.connect(this.rej); F.poner([.45, .75, .35]); this.enchufar(); }).catch((e: any) => console.warn("bosque sonido: sin cuerdas,", e && e.message || e)); }
    // la nota de cada árbol crece cuando le llega la ráfaga A ÉL, con su propio ritmo lento encima: la mezcla no se repite
    for (let i = 0; i < this.aves.length; i++) { const a = this.aves[i], q = (a.x * .8 + a.z * .6) * .22, l = Math.max(0, Math.sin(t * .55 - q) * .6 + .4 * Math.sin(t * (.07 + .013 * i) + i * 2.1)); a.g.gain.setTargetAtTime(l * l, ya, .6);
      if (cu && this.fa && a.l < .3 && l >= .3 && ya > (a.pul || 0)) { this.fa.nota(a.nota * (this.r() < .3 ? 4 : 2), ya + .25 * this.r(), i); a.pul = ya + 1.2; this.pulsadas++; } a.l = l; }
    v.vb.frequency.setTargetAtTime(140 * tono, ya, .3); v.vg.gain.setTargetAtTime(k * (.06 + .21 * s), ya, .25); v.vf.frequency.setTargetAtTime((260 + 620 * s * k) * tono, ya, .3); v.sg.gain.setTargetAtTime(k * .7 * s * s, ya, .3); v.sf.frequency.setTargetAtTime((480 + 320 * s) * tono, ya, .5); v.hg.gain.setTargetAtTime(k * (.10 + 1.2 * s * s) / (1 + d * .22), ya, .2);
    this.anidar(B.T); if (!B.porPlantar.length) this.nido(); if (this.aves.length) { if (!this.prox) this.prox = ya + 1.5; else if (pj && ya > this.prox) { this.cantar(this.aves[Math.floor(this.r() * this.aves.length)]); this.prox = ya + (2.2 + 6.5 * this.r()) / pj; } }
    this.grillar(B, noc, pr("sonido_grillos", 1, 0, 3), ya);
    let z: any = null, zd = 3.2; for (const a of animales) if (a.e != "mariposa") { const l = a.o.position.distanceTo(p); if (l < zd) { zd = l; z = a; } } if (z) { this.poner(v.zp, z.o.position.x, z.o.position.y, z.o.position.z); v.zo.frequency.setTargetAtTime(z.e == "abeja" ? 172 + 34 * z.ve : 78, ya, .08); } v.zg.gain.setTargetAtTime(z ? .016 * (1 - zd / 3.2) : 0, ya, .15);
  }
  /** al salir del casco */
  callar() { if (this.ctx && this.ctx.state == "running") { this.salida.gain.setTargetAtTime(0, this.ctx.currentTime, .05); const x = this.ctx; setTimeout(() => x.suspend().catch(() => 0), 300); } this.prox = 0; }
}
