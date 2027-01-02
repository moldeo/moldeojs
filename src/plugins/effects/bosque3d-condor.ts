import * as THREE from "three";
/**
 * EL CÓNDOR (FCA #217, 27-dic-2026: «un águila o un cóndor volando en ocho» por encima de uno, debajo de las nubes).
 * La misma gramática que los otros animales (bosque3d-animales.ts): el ala es UNA curva, del hombro a la mano, y de ella nacen las plumas; en la punta se abren como dedos.
 * Dos dibujos de la misma forma, como el terreno y los árboles: `realista` 1 = plumas macizas con la luz del cielo; 0 = las hebras de cada pluma.
 * Planea: en las curvas se inclina lo que pide su velocidad, y cada tanto aletea dos o tres veces. El ocho sigue de a poco a quien camina.
 * Más alto y en círculos grandes (FCA #223: «que vuele muchísimo más alto, lento, un poco por debajo de la nube… y en círculos grandes»). Señalarlo y gatillar es pasar al modo águila.
 * Son tres (FCA, 2-ene-2027: «2 o 3 cóndores»), como en una térmica: el mismo centro, cada uno con su radio, su altura y su momento de aletear. Se puede ir con cualquiera: el elegido pasa a ser `B.condor`.
 * .cfg: `condor` 0 = no hay · `condores` cuántos, de 1 a 3 · `condor_alto` metros sobre el suelo · `condor_ancho` metros de punta a punta · `condor_ocho` 1 = en ocho, 0 = en círculo.
 */
const V = 8.5, G = 9.8, NEGRO = [.030, .030, .036], GRIS = [.075, .075, .085], BLANCO = [.50, .50, .485], CUELLO = [.95, .94, .90], PIEL = [.36, .20, .17], PICO = [.72, .66, .52];
const VS = `uniform float uBate, uFase, uAbre; attribute float aAla; attribute vec3 aN, aC; varying vec3 n, c, w; varying float z, ala;
/** el ala: sube y baja desde el hombro, y la punta llega tarde y se curva */
vec3 bate(vec3 p, float u) { float s = sign(u), k = abs(u), a = 0.10 + 0.10 * k * k + uBate * (0.62 * sin(uFase - 1.3 * k) + 0.08), x = abs(p.x) - 0.10; if (x <= 0.0) return p; return vec3(s * (0.10 + x * cos(a)), p.y + x * sin(a) + uAbre * 0.16 * k * k * k * x, p.z - 0.10 * uBate * k * x * cos(uFase)); }
void main() { vec3 p = position, N = aN; if (aAla != 0.0) { p = bate(position, aAla); float a = 0.12 + uBate * 0.6 * sin(uFase - 1.3 * abs(aAla)); N = vec3(-sign(aAla) * sin(a) * aN.y + aN.x * cos(a), aN.y * cos(a), aN.z); }
  n = normalize(mat3(modelMatrix) * N); c = aC; ala = min(1.0, abs(aAla) * 20.0); vec4 q = modelMatrix * vec4(p, 1.0); w = q.xyz; q = viewMatrix * q; z = -q.z; gl_Position = projectionMatrix * q; }`;
const FS = `precision highp float; uniform vec3 uSolDir, uSolCol, uLunaDir, uLunaCol, uAmbiente, uHorizonte, tinte; uniform float niebla, uReal; varying vec3 n, c, w; varying float z, ala;
void main() { vec3 N = normalize(n), v = normalize(cameraPosition - w); vec3 c0 = c; if (dot(N, v) < 0.0) { N = -N; c0 = mix(c, min(c, vec3(0.055, 0.055, 0.062)), ala); }   // el paño claro es de arriba: desde el suelo se lo ve oscuro
  vec3 l = c0 * (uAmbiente * (0.70 + 0.30 * N.y) + uSolCol * max(0.0, dot(N, uSolDir)) + uLunaCol * max(0.0, dot(N, uLunaDir))) + (c0 * 0.35 + vec3(0.010, 0.008, 0.005)) * uSolCol * max(0.0, dot(-N, uSolDir));   // a contraluz, la pluma deja pasar un poco
  float pl = smoothstep(0.7, 0.9, c.g) * (1.0 - ala); l += pl * c * (0.30 * uSolCol + 0.55 * uLunaCol + 0.35 * uAmbiente) * (0.55 + 0.45 * pow(1.0 - abs(dot(N, v)), 2.0));   // el collar de plumón blanco: la luz le entra y se ve de lejos, también de noche (FCA #237)
  gl_FragColor = vec4(mix(uHorizonte, l, exp(-max(0.0, z - 8.0) * niebla * 0.18)) * tinte, uReal); }`;
const FS_L = `precision highp float; uniform vec3 tinte; uniform float uReal; varying vec3 c; varying float z; void main() { gl_FragColor = vec4((c * 0.45 + vec3(0.10, 0.24, 0.27)) * (1.0 - uReal) * tinte, 1.0); }`;

export class Condor {
  /** `i` = cuál de los tres */ constructor(private i = 0) { this.th = .6 + i * 2.2; this.espera = 5 + i * 3.7; }
  malla: any = null; /** lo que lo corre quien va con él (bosque3d-sigue) */ manda: any = null; private ancho = 0; private sobre = 0; private U: any; private fase = 0; private th = .6; private bate = 0; private espera = 5; private c = new THREE.Vector3(1e9, 0, 0); private banda = 0; private y = 0; private sesgo = .3;
  /** para la prueba y para quien quiera seguirlo */ rumbo = 0; get inclina(): number { return this.banda; }

  private armar(E: any, un: any) {
    const P: number[] = [], N: number[] = [], C: number[] = [], A: number[] = [], I: number[] = [], L: number[] = [];
    const punto = (p: number[], n: number[], c: number[], a: number) => { P.push(...p); N.push(...n); C.push(...c); A.push(a); return A.length - 1; };
    /** una pluma: nace en `o`, va hacia `d` (x, z), `l` de largo, `a` de ancho, `cae` = cuánto baja la punta */
    const pluma = (o: number[], d: number[], l: number, a: number, col: (t: number) => number[], u0: number, u1: number, cae: number, punta: number) => {
      const m = Math.hypot(d[0], d[1]) || 1, dx = d[0] / m, dz = d[1] / m, K = 5; let antes: number[] = null;
      for (let i = 0; i <= K; i++) { const t = i / K, g = a * (.55 + .45 * Math.min(1, t * 4)) * (t < .6 ? 1 : 1 - (1 - punta) * Math.pow((t - .6) / .4, 1.6)), x = o[0] + dx * l * t, z = o[2] + dz * l * t, y = o[1] - cae * t * t * l, u = u0 + (u1 - u0) * t, q = col(t), f = [-1, 0, 1].map((k) => punto([x - dz * g * k * .5, y + (k ? 0 : g * .10), z + dx * g * k * .5], [-dz * k * .35, .94, dx * k * .35], q, u));
        if (antes) { for (let k = 0; k < 2; k++) I.push(antes[k], antes[k + 1], f[k], antes[k + 1], f[k + 1], f[k]); for (let k = 0; k < 3; k++) L.push(antes[k], f[k]); } antes = f; }
      L.push(antes[0], antes[1], antes[1], antes[2]);
    };
    const X = [.12, .38, .66, .98, 1.16], Z = [.26, .36, .43, .36, .24], borde = (t: number) => { const q = Math.max(0, Math.min(.9999, t)) * 4, i = Math.floor(q), f = q - i, s = f * f * (3 - 2 * f); return [X[i] + (X[i + 1] - X[i]) * f, Z[i] + (Z[i + 1] - Z[i]) * s]; };
    for (const s of [-1, 1]) {
      const pon = (t: number, y: number, dx: number, dz: number, l: number, a: number, c: (t: number) => number[], cae: number, punta: number) => { const b = borde(t), u = b[0] / 1.6, e = (b[0] + dx / Math.hypot(dx, dz) * l) / 1.6; pluma([s * b[0], y, b[1]], [s * dx, dz], l, a, c, s * u, s * Math.min(1, e), cae, punta); };
      for (let i = 0; i < 17; i++) { const t = i / 16 * .80; pon(t, 0, .02 + .16 * t, -1, .60 - .10 * t, .098, (q) => q > .35 && t > .08 ? BLANCO.map((x, k) => x * .55 + GRIS[k] * .45) : NEGRO, .05, .55); }   // las del brazo: por arriba, el paño claro del cóndor
      for (let i = 0; i < 8; i++) { const f = i / 7, a = -1.25 + 1.62 * f; pon(.82 + .18 * f, .004 * i, Math.cos(a), Math.sin(a), .62 + .16 * Math.sin(f * 2.6), .088 - .018 * f, () => NEGRO, .02, .30); }   // los dedos
      for (let i = 0; i < 15; i++) { const t = i / 14 * .95; pon(t, .018, .05 + .2 * t, -1, .25 - .06 * t, .11, (q) => q > .55 ? GRIS : NEGRO, .10, .7); }   // las que cubren
      for (let i = 0; i < 16; i++) { const a = borde(i / 16), b = borde((i + 1) / 16), g = (x: number[], y: number, z: number) => punto([s * x[0], y, x[1] + z], [0, y > 0 ? .8 : -.5, .6], NEGRO, s * x[0] / 1.6), p = [g(a, .02, 0), g(b, .02, 0), g(a, -.012, .022), g(b, -.012, .022), g(a, -.02, -.05), g(b, -.02, -.05)]; I.push(p[0], p[1], p[2], p[1], p[3], p[2], p[2], p[3], p[4], p[3], p[5], p[4]); L.push(p[2], p[3]); }   // el brazo
    }
    for (let i = 0; i < 12; i++) { const f = i / 11 * 2 - 1, a = f * .42; pluma([f * .06, .0, -.34], [Math.sin(a), -Math.cos(a)], .42 - .05 * f * f, .085, () => NEGRO, 0, 0, .05, .6); }
    // el cuerpo: [z, radio, alto del eje, color]
    const F: [number, number, number, number[]][] = [[-.50, .02, .0, NEGRO], [-.38, .075, .0, NEGRO], [-.18, .125, -.02, NEGRO], [.04, .150, -.03, NEGRO], [.22, .130, -.02, NEGRO], [.31, .100, .0, NEGRO], [.305, .118, .0, CUELLO], [.33, .172, .004, CUELLO], [.365, .166, .008, CUELLO], [.40, .125, .01, CUELLO], [.425, .060, .012, CUELLO], [.43, .055, .012, PIEL], [.46, .044, .014, PIEL], [.50, .050, .017, PIEL], [.54, .042, .012, PIEL], [.558, .026, .004, PICO], [.590, .021, -.002, PICO], [.612, .014, -.016, PICO], [.612, .004, -.036, PICO]], S = 14; let fila = -1;
    for (const f of F) { const o = A.length; for (let k = 0; k < S; k++) { const a = k / S * 6.2831853, pl = f[3] === CUELLO && k % 2 ? .84 : 1; punto([Math.cos(a) * f[1] * pl, f[2] + Math.sin(a) * f[1] * .9 * pl, f[0]], [Math.cos(a), Math.sin(a), 0], f[3], 0); } if (fila >= 0) for (let k = 0; k < S; k++) { const e = (k + 1) % S; I.push(fila + k, o + k, fila + e, fila + e, o + k, o + e); if (k % 2 == 0) L.push(fila + k, o + k); } for (let k = 0; k < S; k++) if (f[1] > .03) L.push(o + k, o + (k + 1) % S); fila = o; }
    const at = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n), con = (i: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", p); g.setAttribute("aN", q); g.setAttribute("aC", r); g.setAttribute("aAla", w); g.setIndex(i); return g; }, p = at(P, 3), q = at(N, 3), r = at(C, 3), w = at(A, 1);
    this.U = { uBate: { value: 0 }, uFase: { value: 0 }, uAbre: { value: 1 }, uReal: { value: 1 }, uSolDir: E.sol.dir, uSolCol: E.sol.col, uLunaDir: E.luna.dir, uLunaCol: E.luna.col, uAmbiente: E.ambiente, uHorizonte: E.horizonte, niebla: un.niebla, tinte: un.tinte };
    const M = new THREE.Mesh(con(I), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true })), H = new THREE.LineSegments(con(L), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: FS_L, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.malla = new THREE.Group(); this.malla.name = "condor"; this.malla.add(M); this.malla.add(H); M.renderOrder = -15; H.renderOrder = -9; M.frustumCulled = H.frustumCulled = false; this.malla.rotation.order = "YXZ";
  }

  /** cada cuadro, con `B.pos` = quien mira, parado. `E` = la luz de la escena */
  cuadro(B: any, E: any, dt: number) {
    const si = B.num("condor", 0) > .5 && this.i < Math.round(B.num("condores", 3)) && !B.plantado && !!B.datos && !B.aguila.llena; if (!si) { if (this.malla) this.malla.visible = false; this.c.x = 1e9; return; }
    if (!this.malla) { this.armar(E, B.un); B.Scene.add(this.malla); } this.malla.visible = true;
    const con = B.sigue.condor, aq = Math.max(6, B.num("condor_ancho", 110)) / 2 * [1, .78, 1.2][this.i], a = this.ancho = this.ancho ? this.ancho + (aq - this.ancho) * (1 - Math.exp(-dt * .5)) : aq, Hq = Math.max(4, B.num("condor_alto", 60)) * [1, 1.14, .88][this.i], H = this.sobre = this.sobre ? this.sobre + (Hq - this.sobre) * (1 - Math.exp(-dt * .6)) : Hq, ocho = B.num("condor_ocho", 0) > .5, al = B.vuela.alza, k = 1 - Math.exp(-dt * (con ? .12 : .25)), p = con ? B.sigue.medio : B.pos;   // con alguien encima ronda el centro del bosque: si siguiera a quien lo mira, se perseguiría a sí mismo
   
    if (Math.hypot(p.x - this.c.x, p.z - this.c.z) > Math.max(60, a * 3)) { this.c.set(p.x, 0, p.z); this.y = -1e9; this.sesgo = B.yaw + .35; } this.c.x += (p.x - this.c.x) * k; this.c.z += (p.z - this.c.z) * k;
    // el ocho: x = a·sen, z = a·sen·cos. Se avanza por metros, no por ángulo: la velocidad es siempre la misma
    const t = this.th, dx = a * Math.cos(t), dz = ocho ? a * Math.cos(2 * t) : -a * Math.sin(t), v = Math.hypot(dx, dz), curva = ocho ? (dx * (-2 * a * Math.sin(2 * t)) + dz * a * Math.sin(t)) / (v * v * v) : -1 / a; this.th = (t + V * dt / v) % 6.2831853;
    const x = a * Math.sin(this.th), z = a * Math.cos(this.th) * (ocho ? Math.sin(this.th) : 1), cs = Math.cos(this.sesgo), sn = Math.sin(this.sesgo), sube = 1.1 * Math.sin(this.th * 2 + .6), junto = con || this.i ? 0 : 5 * Math.exp(-Math.pow((al - H) / 4, 2));   // si quien mira vuela a su altura, pasa por encima
    const piso = B.alto(this.c.x, this.c.z), y = piso + H + junto + sube, y0 = this.y; this.y = y0 < -1e8 ? y : y0 + (y - y0) * (1 - Math.exp(-dt * 1.2)); const G3 = this.malla; G3.position.set(this.c.x + x * cs + z * sn, this.y, this.c.z - x * sn + z * cs);
    const ex = dx * cs + dz * sn, ez = -dx * sn + dz * cs; this.rumbo = B.sigue.empuje(this, G3.position, Math.atan2(ex, ez), dt); const quiere = Math.max(-.85, Math.min(.85, Math.atan(V * V * curva / G))); this.banda += (quiere - this.banda) * (1 - Math.exp(-dt * 2.2));
    // aletea cada tanto; el resto, planea
    this.espera -= dt; if (this.espera < -2.6) this.espera = 9 + 7 * Math.abs(Math.sin(this.fase * 3.7 + t)); const q = this.espera < 0 ? Math.min(1, -this.espera / .5, (2.6 + this.espera) / .7) : 0; this.bate += (Math.max(0, q) - this.bate) * (1 - Math.exp(-dt * 6)); this.fase = (this.fase + dt * 7.2) % 6.2831853;
    G3.rotation.set(-.05 - .05 * Math.cos(this.th * 2 + .6) - .06 * this.bate, this.rumbo, this.banda, "YXZ"); const U = this.U; U.uBate.value = this.bate; U.uFase.value = this.fase; U.uAbre.value = 1 - .4 * this.bate; const re = Math.max(0, Math.min(1, B.num("realista", 0))); U.uReal.value = Math.min(1, re * 1.6); G3.children[0].visible = re > .01; G3.children[1].visible = re < .62;
  }
}
