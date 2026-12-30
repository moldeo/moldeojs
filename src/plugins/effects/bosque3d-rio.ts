import * as THREE from "three";
/**
 * EL RÍO (FCA 29-dic-2026, #269: «un valle MeLi, con un río»): baja desde el árbol del que salen todos y pasa junto a los demás. Es lo que va de uno a los otros: cada versión nueva.
 * `rio` en el .json = [[x, z], …] en metros, de la fuente a la desembocadura. Es una cinta apoyada en el terreno: se angosta arriba y se ensancha abajo; el dibujo del agua corre siempre cuesta abajo.
 */
const VS = `attribute vec3 cu; varying vec3 q; varying vec3 w; void main() { q = cu; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `precision highp float; varying vec3 q; varying vec3 w; uniform float t, uReal, niebla; uniform vec3 uSol, uCieloC, uHorizonte;
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float ru(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + 1.0), f.x), f.y); }
float agua(vec2 p) { return ru(vec2(p.x * 3.2, p.y * 1.1 - t * 1.15)) * 0.6 + ru(vec2(p.x * 7.0 + 3.0, p.y * 2.6 - t * 1.9)) * 0.4; }
void main() {
  vec2 p = vec2(q.x * q.z, q.y); float o = agua(p), e = 0.06; vec3 n = normalize(vec3((o - agua(p + vec2(e, 0.0))) * 1.1, 1.0, (o - agua(p + vec2(0.0, e))) * 1.1)), v = normalize(cameraPosition - w); float z = length(cameraPosition - w);
  float f = 0.06 + 0.94 * pow(1.0 - max(0.0, dot(n, v)), 5.0), brillo = pow(max(0.0, dot(n, normalize(v + normalize(uSol)))), 90.0) * step(0.0, uSol.y), orilla = 1.0 - smoothstep(0.62, 1.0, abs(q.x) + 0.22 * (ru(p * 2.3) - 0.5)), espuma = smoothstep(0.66, 0.86, o) * (0.25 + 0.75 * smoothstep(0.3, 0.85, abs(q.x)));
  float luz = 0.25 + 0.75 * clamp(uSol.y * 2.5 + 0.2, 0.0, 1.0); vec3 hondo = vec3(0.03, 0.15, 0.17) * luz, c = mix(hondo, uCieloC, f) + (vec3(0.55, 0.62, 0.62) * espuma * 0.35 + vec3(1.0, 0.93, 0.8) * brillo) * luz;
  float hilo = smoothstep(0.80, 1.0, sin((q.x * 9.0 + 1.6 * ru(vec2(q.y * 0.8 - t * 0.4, 2.0))) * 3.0)) * (0.35 + 0.65 * smoothstep(0.55, 0.9, sin(q.y * 1.3 - t * 2.2 + q.x * 4.0) * 0.5 + 0.5)); vec3 neon = vec3(0.16, 0.62, 0.78) * hilo;   // en el dibujo de luz, el agua son hilos que corren
  c = mix(uHorizonte, c, exp(-max(0.0, z * 0.8 - 6.0) * niebla * 0.6)); gl_FragColor = vec4(mix(neon, c, uReal), orilla * mix(hilo, 0.94, uReal));
}`;
export class Rio {
  malla: any = null; private U: any;
  constructor(private un: any) { this.U = { t: un.t, niebla: un.niebla, uReal: { value: 0 }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uCieloC: { value: new THREE.Vector3(.35, .5, .7) }, uHorizonte: { value: new THREE.Vector3(.3, .4, .5) } }; }
  /** `L` = los puntos · `alto` = la altura del terreno */
  trazar(L: number[][], alto: (x: number, z: number) => number, S: any) {
    this.soltar(); const Q = (L || []).filter((p) => p && isFinite(p[0]) && isFinite(p[1])).slice(0, 80); if (Q.length < 2) return; const K = new THREE.CatmullRomCurve3(Q.map((p) => new THREE.Vector3(p[0], 0, p[1]))), l = K.getLength(), n = Math.min(400, Math.max(8, Math.ceil(l / .22))), A = 6, P: number[] = [], C: number[] = [], I: number[] = [];
    // corre cuesta abajo: el agua nunca queda más alta que un paso antes
    let y0 = 1e9; for (let i = 0; i <= n; i++) { const u = i / n, c = K.getPointAt(u), d = K.getTangentAt(u), an = .30 + .75 * Math.sqrt(u) + .10 * Math.sin(u * 23), y = Math.min(y0, alto(c.x, c.z) + .07); y0 = Math.max(y, alto(c.x, c.z) + .03); for (let j = 0; j <= A; j++) { const s = j / A * 2 - 1, x = c.x - d.z * s * an, z = c.z + d.x * s * an; P.push(x, Math.max(y0, alto(x, z) + .025), z); C.push(s, u * l, an); if (i < n && j < A) { const a = i * (A + 1) + j; I.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("cu", new THREE.BufferAttribute(new Float32Array(C), 3)); g.setIndex(I);
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); this.malla.frustumCulled = false; this.malla.renderOrder = -14; this.malla.name = "rio"; S.add(this.malla);
  }
  cuadro(real: number, E: any, ver: boolean) { if (!this.malla) return; this.malla.visible = ver; this.U.uReal.value = real; if (E.sol && E.sol.dir) this.U.uSol.value.copy(E.sol.dir.value); const h = E.horizonte && E.horizonte.value; if (h) { if (h.r !== undefined) this.U.uHorizonte.value.set(h.r, h.g, h.b); else this.U.uHorizonte.value.copy(h); this.U.uCieloC.value.copy(this.U.uHorizonte.value); } }
  soltar() { const m = this.malla; if (!m) return; this.malla = null; if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }
}
