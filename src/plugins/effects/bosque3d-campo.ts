import * as THREE from "three";
/**
 * EL CAMPO MAGNÉTICO DE LA TIERRA (FCA 29-dic-2026: «lo que falta es que se vean las líneas magnéticas de la Tierra… cómo afecta el Sol ese campo según dónde cae»).
 * Se ve al subir hasta tener la Tierra entera. Las líneas salen del sur y entran por el norte; el viento del Sol las aplasta de su lado (a unos 10 radios) y las estira en una cola del otro. Giran con la hora y se inclinan con la época.
 * Qué es medido: el polo geomagnético (IGRF 2025), la dirección del Sol de ese momento, la distancia y la forma del borde (Shue 1997). Qué es aproximado: el campo es un dipolo, su imagen del lado del Sol y una hoja de corriente en la cola, no un modelo de investigación.
 * Las alturas están comprimidas (ALTO) para que entre en la vista: la forma es la real, la distancia no. El signo no se dibuja acá: es simbólico, y esto se mide.
 * Son pocas y anchas, con resplandor, como las de los planetas (FCA #244: «demasiadas líneas… máximo 10-15, como una textura»): 12 del campo y 3 del viento, cada una una cinta que mira a quien la ve.
 */
const G = Math.PI / 180, POLO = [80.8, -72.7], NARIZ = 10.2, ALTO = .13, LAT = [61, 72], LON = 6, PASOS = 260, COLA = 46, VIENTO = 3, PV = 70;
/** Shue 1997: a qué distancia está el borde, a un ángulo del Sol */
export const borde = (c: number) => NARIZ * Math.pow(2 / Math.max(.02, 1 + c), .58);
/** el campo en el punto (x hacia el Sol, z hacia el norte), en radios. `n` = hacia dónde apunta el polo norte magnético, en esos ejes */
export function campo(x: number, y: number, z: number, n: number[], B: number[]) {
  const d = (X: number, a: number[], s: number) => { const r2 = X * X + y * y + z * z, r = Math.sqrt(r2), k = 1 / (r2 * r), m = -(a[0] * X + a[1] * y + a[2] * z) / r2 * 3; B[0] += s * k * (m * X + a[0]); B[1] += s * k * (m * y + a[1]); B[2] += s * k * (m * z + a[2]); };
  B[0] = B[1] = B[2] = 0; d(x, n, 1); d(x - 2 * NARIZ, [-n[0], n[1], n[2]], 1); const g = Math.max(0, Math.min(1, (-x - 5) / 9)); if (g > 0) B[0] += .0016 * g * g * (3 - 2 * g) * Math.tanh((z - n[0] * -5) / 1.8);
}
const VS = "attribute vec3 dato,tono,va;uniform mediump float k;varying vec3 c;varying float s,x;void main(){s=dato.x;x=dato.z;c=tono*dato.y*k;vec4 p=modelViewMatrix*vec4(position,1.);vec3 T=(modelViewMatrix*vec4(va,0.)).xyz,N=cross(normalize(T),normalize(p.xyz));p.xyz+=N/max(.05,length(N))*x*.034*length(p.xyz)*(.35+.65*dato.y);gl_Position=projectionMatrix*p;}";
const FS = "precision mediump float;uniform mediump float k;uniform highp float t;varying vec3 c;varying float s,x;void main(){float o=fract(s-t),b=1.-abs(x),q=.55+1.0*smoothstep(.62,.96,o)*(1.-smoothstep(.96,1.,o));gl_FragColor=vec4(c*q*(.80*exp(-x*x*420.)+.20*exp(-x*x*22.)+.13*b*b),1.);}";
export class Campo {
  malla: any; viento: any; /** cuántas líneas quedaron cerradas y cuántas se van por la cola */ info: any = null; private U: any = { k: { value: 0 }, t: { value: 0 } }; private W: any = { k: this.U.k, t: { value: 0 } }; private sol = new THREE.Vector3(9, 9, 9);
  static material(U: any = { k: { value: 0 }, t: { value: 0 } }): any { return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, transparent: true, side: THREE.DoubleSide, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending }); }
  private hilos(max: number, U: any): any {
    const g = new THREE.BufferGeometry(); for (const [n, k] of [["position", 3], ["tono", 3], ["dato", 3], ["va", 3]] as any[]) { const a = new THREE.BufferAttribute(new Float32Array(max * 2 * k), k); if (g.setAttribute) g.setAttribute(n, a); else (g as any).addAttribute(n, a); }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(max * 6), 1)); const m: any = new THREE.Mesh(g, Campo.material(U)); m.frustumCulled = false; m.renderOrder = 19.5; m.visible = false; m.userData = { max, n: 0, i: 0, p: new Float32Array(max * 6), c: new Float32Array(max * 6), d: new Float32Array(max * 6), v: new Float32Array(max * 6), I: new Uint16Array(max * 6) }; return m;
  }
  /** L = puntos [x, y, z, luz] en ejes del Sol */
  private hilo(m: any, L: number[][], M: any, tono: (x: number) => number[], vueltas: number) {
    const A = m.userData, v = new THREE.Vector3(); let s = 0; const P = L.map((p, i) => { if (i) s += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1], p[2] - L[i - 1][2]); const r = Math.hypot(p[0], p[1], p[2]), e = (1 + (r - 1) * ALTO) / r; v.set(p[0] * e, p[1] * e, p[2] * e).applyMatrix4(M); return [v.x, v.y, v.z, s, p[3], p[0]]; });
    const de = (s % 1) * 7.3; for (let i = 0; i < P.length; i++) { if (A.n >= A.max) return; const q = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], c = tono(q[5]), o = A.n++ * 2; for (const l of [0, 1]) { const j = (o + l) * 3; A.p.set([q[0], q[1], q[2]], j); A.c.set(c, j); A.d.set([de + q[3] / Math.max(.1, s) * vueltas, q[4], l * 2 - 1], j); A.v.set([b[0] - a[0], b[1] - a[1], b[2] - a[2]], j); } if (i) { A.I.set([o - 2, o - 1, o, o - 1, o + 1, o], A.i); A.i += 6; } }
  }
  /** lo que falta hacer: unas líneas por cuadro, para que el casco no se trabe; lo de antes se sigue viendo hasta que está todo */ private falta: any[] = [];
  private armar(sol: any) {
    if (!this.malla) { this.malla = this.hilos(LON * LAT.length * 2 * (PASOS + 1), this.U); this.viento = this.hilos(VIENTO * PV, this.W); this.malla.name = "campo"; this.viento.name = "viento-solar"; }
    const N = new THREE.Vector3(Math.cos(POLO[0] * G) * Math.sin(POLO[1] * G), Math.sin(POLO[0] * G), Math.cos(POLO[0] * G) * Math.cos(POLO[1] * G)), X = sol.clone().normalize(), Y = N.clone().cross(X).normalize(), Z = X.clone().cross(Y).normalize(), M = new THREE.Matrix4().makeBasis(X, Y, Z);
    const n = [N.dot(X), 0, N.dot(Z)], e1 = [n[2], 0, -n[0]], B = [0, 0, 0]; for (const m of [this.malla, this.viento]) m.userData.n = m.userData.i = 0; let cierran = 0, abren = 0;
    const T = (x: number) => { const k = Math.max(0, Math.min(1, (x + 7) / 14)); return [.42 + .58 * k, .52 + .18 * k, 1 - .62 * k]; };
    const traza = (la: number, lo: number, s: number): boolean => {
      const c = Math.cos(la * G), h = Math.sin(la * G) * s, a = c * Math.cos(lo), b = c * Math.sin(lo); let p = [n[0] * h + e1[0] * a, b, n[2] * h + e1[2] * a], cae = false; const L: number[][] = [[p[0], p[1], p[2], 0]], sg = s;   // en el norte el campo entra: hacia afuera se lo recorre al revés
      for (let i = 0; i < PASOS; i++) { const r = Math.hypot(p[0], p[1], p[2]), ds = Math.max(.05, .055 * r) * -sg; campo(p[0], p[1], p[2], n, B); let q = Math.hypot(B[0], B[1], B[2]) || 1; const m = [p[0] + B[0] / q * ds / 2, p[1] + B[1] / q * ds / 2, p[2] + B[2] / q * ds / 2]; campo(m[0], m[1], m[2], n, B); q = Math.hypot(B[0], B[1], B[2]) || 1; p = [p[0] + B[0] / q * ds, p[1] + B[1] / q * ds, p[2] + B[2] / q * ds]; const R = Math.hypot(p[0], p[1], p[2]); if (R < 1) { cae = true; break; } if (p[0] < -COLA || R > COLA + 6) break; if (R > 1.03) L.push([p[0], p[1], p[2], 0]); }
      if (!cae && s < 0 && la < 74) return cae; const f = L.length; L.forEach((q, i) => { const R = Math.hypot(q[0], q[1], q[2]); q[3] = Math.min(1, i / 5) * (cae ? Math.min(1, (f - 1 - i) / 5) : Math.max(0, 1 - Math.max(0, -q[0]) / COLA)) * (R > borde(q[0] / R) * 1.12 && q[0] > -10 ? .25 : 1); }); this.hilo(this.malla, L, M, T, cae ? 2 : 3); if (cae) cierran++; else abren++; return cae;
    };
    for (let j = 0; j < LON; j++) for (const la of LAT) { const lo = (j + (LAT.indexOf(la) % 2) * .5) / LON * 2 * Math.PI; this.falta.push(() => { if (!traza(la, lo, 1)) traza(la, lo, -1); }); }
    for (let j = 0; j < VIENTO; j++) this.falta.push(() => { const f = (j + .5) / VIENTO * 2 * Math.PI, b = 1.2 + 3.4 * ((j * 7) % 5) / 4, L: number[][] = [], Q: number[] = []; for (let i = 0; i < PV; i++) { const u = i / (PV - 1), x = 26 - u * 66; let ro = 0; if (x < NARIZ) { let c = 1; for (let v = 0; v < 24; v++) { const R = borde(c); c = Math.max(-.97, Math.min(1, c + (x - R * c) / (R * 1.6))); } ro = borde(c) * Math.sqrt(Math.max(0, 1 - c * c)); } Q.push(Math.sqrt(b * b + ro * ro * 1.3)); L.push([x, 0, 0, .55 * Math.min(1, u * 5) * Math.min(1, (1 - u) * 3)]); }
      for (let v = 0; v < 14; v++) for (let i = 1, a = Q[0]; i < PV - 1; i++) { const o = Q[i]; Q[i] = (a + 2 * o + Q[i + 1]) / 4; a = o; }   // se abre antes de llegar, como el agua delante de una piedra
      L.forEach((q, i) => { q[1] = Q[i] * Math.cos(f); q[2] = Q[i] * Math.sin(f); }); this.hilo(this.viento, L, M, () => [1, .80, .46], 2); });
    this.falta.push(() => { this.info = { cierran, abren, puntos: this.malla.userData.n, inclina: Math.asin(n[0]) / G }; for (const m of [this.malla, this.viento]) { m.geometry.setDrawRange(0, m.userData.i); m.geometry.index.array.set(m.userData.I); m.geometry.index.needsUpdate = true; m.geometry.attributes.va.array.set(m.userData.v); m.geometry.attributes.position.array.set(m.userData.p); m.geometry.attributes.tono.array.set(m.userData.c); m.geometry.attributes.dato.array.set(m.userData.d); for (const a of Object.keys(m.geometry.attributes)) m.geometry.attributes[a].needsUpdate = true; } });
  }
  /** cada cuadro. `sol` = hacia dónde está, visto desde el planeta (Y = polo norte, Z = Greenwich) · `k` = cuánto se ve · `t` = reloj, en segundos */
  cuadro(grupo: any, sol: any, k: number, t: number) {
    if (k < .004) { if (this.malla) this.malla.visible = this.viento.visible = false; return; } const v = sol.clone().normalize();
    if (!this.falta.length && (v.distanceTo(this.sol) > .012 || !this.malla)) { this.sol.copy(v); this.armar(v); if (!this.info) { this.malla.geometry.setDrawRange(0, 0); this.viento.geometry.setDrawRange(0, 0); } }
    for (let i = 0; i < 6 && this.falta.length; i++) this.falta.shift()(); if (this.malla.parent != grupo) grupo.add(this.malla, this.viento);
    this.malla.visible = this.viento.visible = true; this.U.k.value = k; this.U.t.value = (t * .10) % 64; this.W.t.value = (t * .32) % 64;
  }
}
