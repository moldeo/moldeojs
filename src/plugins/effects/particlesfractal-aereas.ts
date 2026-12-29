import * as THREE from "three";
/**
 * RAÍCES AÉREAS (tipos de raíz, idea de ProcThreeTree; el gomero las tiene). Bajan de las ramas que se tienden: las que llegan al suelo engrosan y se vuelven tronco, las otras cuelgan.
 * Nacen de la memoria del recorrido, como todo el árbol: cada una sale de un punto real de una rama y se mueve con ella. `aereas` = cuántas (0 = ninguna).
 */
const VS = `
uniform float uFilas, uHaz, uGira, uEsc, uRas, uReal; attribute vec3 aDe; attribute vec4 aQue, aCual; varying vec3 n, p, wP, epo, vB, vT; varying vec2 k; varying float z, sube, vA;
void main() {   // aQue = cuánto bajó, ángulo, grosor, fila de la rama · aCual = hasta dónde llega (1 = al suelo), azar, corrimiento x, z
  float h = aQue.x, a = aQue.y, crece = smoothstep(0.80, 1.0, uFilas), c = cos(uGira), d = sin(uGira), llega = step(0.99, aCual.x); vec3 m = aDe * uEsc; m = vec3(m.x * c - m.z * d, m.y, m.x * d + m.z * c);
  vec2 x = m.xz + aCual.zw * uEsc; float piso = uRas > 0.5 ? 0.0 : rel((uBase + vec2(x.x, -x.y)) / uAncho) - rel(uBase / uAncho), largo = (m.y - piso) * aCual.x * crece + 0.12 * uEsc * llega * crece;
  vec3 b = uRas > 0.5 ? vec3(0.0) : brisa(m, t, aQue.w); float baja = h * crece * aCual.x, suelta = 1.0 - llega * h;
  vec3 o = m + b * suelta; o.y -= h * largo; o.xz += aCual.zw * uEsc * baja * baja; float l = h * largo / uEsc * 3.0 + aCual.y * 40.0; o.xz += (0.035 * vec2(sin(l), cos(l * 0.83)) * sin(min(1.0, h * 1.02) * 3.1416) + (1.0 - llega) * h * 0.05 * vec2(sin(t * 0.9 + aCual.y * 30.0), cos(t * 0.7 + aCual.y * 50.0))) * uEsc;
  float r = uHaz * uAncho * uEsc * aQue.z * crece * mix(1.0 - 0.96 * h * h, 0.80 + 0.35 * (1.0 - h) * (1.0 - h) + 1.6 * pow(h, 7.0), llega); vec3 e = vec3(cos(a), 0.0, sin(a)); r *= 1.0 + 0.14 * sin(a * 3.0 + l);
  vB = e * r + o * 0.24; vT = vec3(0.0, 1.0, 0.0); vA = 0.0; o += e * r; p = o; n = normalize(e + vec3(0.0, 0.25 * llega * pow(h, 6.0), 0.0)); epo = vec3(1.0); wP = (modelMatrix * vec4(o, 1.0)).xyz; vec4 q = modelViewMatrix * vec4(o, 1.0); z = -q.z; k = vec2(0.5 + 0.5 * sin(a * 3.0 + l), 0.35); sube = 0.9 + 0.6 * h * (1.0 - llega); gl_Position = projectionMatrix * q;
}`;
const FS_L = `precision highp float; uniform vec3 uMadera, uColor, tinte; uniform float uLuzE, fino, niebla; varying float z; void main() { gl_FragColor = vec4(mix(uMadera, uColor, 0.35) * tinte * 0.22 * uLuzE * fino * exp(-max(0.0, z - 6.0) * niebla), 1.0); }`;

/** `fila(y)` = dónde estaban todas las partículas en ese paso (0–1), en metros sin escalar */
export function aereas(U: any, cuantas: number, semilla: number, fila: (y: number) => Float32Array, alto: number, vasto: number, inc: number, filas: number, comun: string, corteza: string): any {
  let s = Math.floor(semilla * 7) + 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; r(); r();
  // candidatas: puntos de ramas ya tendidas, lejos del tronco y altos. Se eligen separadas entre sí
  const C: number[][] = []; for (const y of [.30, .36, .42, .48, .55, .62]) { const F = fila(y), v: any = {}; for (let i = 0; i < F.length; i += 3) { const l = Math.hypot(F[i], F[i + 2]), k = [F[i], F[i + 1], F[i + 2]].map((q) => Math.round(q * 40)).join(); if (l < vasto * .20 || F[i + 1] < alto * .22 || v[k]) continue; v[k] = 1; C.push([F[i], F[i + 1], F[i + 2], y, l]); } }
  const Q: number[][] = []; for (let n = 0; n < cuantas && C.length; n++) { let m = -1e9, e: number[] = null; for (const c of C) { let v = .30 * r() - .45 * c[1] / alto - .15 * c[4] / vasto; for (const q of Q) { const w = Math.hypot(c[0] - q[0], c[2] - q[2]) / vasto; if (w < .16) v -= 2 * (1 - w / .16); } if (v > m) { m = v; e = c; } } if (m < -1.2) break; Q.push(e); }
  if (!Q.length) return null;
  const D: number[] = [], A: number[] = [], B: number[] = [], I: number[] = [], L: number[] = [], P = 14, K = 7;
  Q.forEach((q, n) => { const llega = n < Q.length * .34 ? 1 : .25 + .45 * r(), az = r(), gr = (llega == 1 ? .055 + .11 * r() * r() : .022 + .022 * r()), dx = (r() - .5) * .5, dz = (r() - .5) * .5, o = D.length / 3;
    for (let i = 0; i <= P; i++) for (let j = 0; j <= K; j++) { D.push(q[0], q[1], q[2]); A.push(i / P, j / K * 6.2831853, gr, q[3]); B.push(llega, az, dx, dz); if (i < P && j < K) { const a = o + i * (K + 1) + j; I.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); if (j % 2 == 0) L.push(a, a + K + 1); } } });
  const at = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n), de = at(D, 3), que = at(A, 4), cual = at(B, 4), con = (i: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", de); g.setAttribute("aDe", de); g.setAttribute("aQue", que); g.setAttribute("aCual", cual); g.setIndex(i); return g; };
  const M = new THREE.Mesh(con(I), new THREE.ShaderMaterial({ vertexShader: comun + VS, fragmentShader: corteza, uniforms: U, extensions: { derivatives: true } as any, transparent: true, side: THREE.DoubleSide })), H = new THREE.LineSegments(con(L), new THREE.ShaderMaterial({ vertexShader: comun + VS, fragmentShader: FS_L, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  M.renderOrder = -17; H.renderOrder = -9; M.frustumCulled = H.frustumCulled = false; const G: any = new THREE.Group(); G.name = "aereas"; G.add(M); G.add(H); G.cuantas = Q.length; return G;
}
