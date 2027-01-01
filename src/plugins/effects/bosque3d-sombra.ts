import * as THREE from "three";
/**
 * SOMBRAS (FCA 27-dic-2026: «cómo pueden funcionar los sistemas de partículas fractales con casting shadow sobre el resto de la escena»).
 * Un mapa de sombras: los árboles cercanos se dibujan otra vez, vistos desde el sol (o la luna), y se guarda sólo a qué distancia está lo primero que toca la luz.
 * Usa los MISMOS shaders de vértices que los dibujan, con la misma memoria del recorrido: la sombra crece y se mueve con el viento igual que el árbol.
 * El que recibe pregunta con sombra(): terreno, pasto, corteza, hojas y flores. Se hace una vez por cuadro, no una por ojo. `sombras` = 0 a 1, cuánta; 0 no calcula nada.
 */
export const SOMBRA = `
uniform float uSombra, uSomLuna, uSomPx, uSomFino; uniform mat4 uSomM; uniform sampler2D tSombra;
#ifndef PF_FONDO
float somToca(vec2 u, float z) { return step(z, texture2D(tSombra, u).r); }
vec3 somEn(vec3 P, out float en) { vec3 u = (uSomM * vec4(P, 1.0)).xyz * 0.5 + 0.5; vec2 d = abs(u.xy - 0.5); en = uSombra * smoothstep(0.5, 0.40, max(d.x, d.y)) * step(abs(u.z - 0.5), 0.499); u.z -= 0.00055; return u; }
#endif
/** cuánta luz directa llega (1 = toda). Para un pixel: nueve lecturas con peso, siempre las mismas: no titila ni cambia de un ojo al otro */
float sombraA(vec3 P) {
#ifdef PF_FONDO
  return 1.0;
#else
  if (uSombra < 0.004) return 1.0; float en; vec3 u = somEn(P, en); if (en <= 0.0) return 1.0;
  if (uSomFino < 0.5) { float a = uSomPx * 0.75, z = u.z; return mix(1.0, 0.25 * (somToca(u.xy + vec2(a, 0.4 * a), z) + somToca(u.xy + vec2(-a, -0.4 * a), z) + somToca(u.xy + vec2(-0.4 * a, a), z) + somToca(u.xy + vec2(0.4 * a, -a), z)), en); }   // en el casco: cuatro lecturas
  vec2 q = u.xy / uSomPx - 0.5, f = fract(q), o = (floor(q) + 0.5) * uSomPx; float x = uSomPx, z = u.z;
  float s = (somToca(o + vec2(-x, -x), z) * (1.0 - f.x) + somToca(o + vec2(0.0, -x), z) + somToca(o + vec2(x, -x), z) * f.x) * (1.0 - f.y) + somToca(o + vec2(-x, 0.0), z) * (1.0 - f.x) + somToca(o, z) + somToca(o + vec2(x, 0.0), z) * f.x + (somToca(o + vec2(-x, x), z) * (1.0 - f.x) + somToca(o + vec2(0.0, x), z) + somToca(o + vec2(x, x), z) * f.x) * f.y;
  return mix(1.0, s * 0.25, en);
#endif
}
/** lo mismo para un vértice: cuatro lecturas */
float sombraVA(vec3 P) {
#ifdef PF_FONDO
  return 1.0;
#else
  if (uSombra < 0.004) return 1.0; float en; vec3 u = somEn(P, en); if (en <= 0.0) return 1.0; float x = uSomPx, z = u.z;
  return mix(1.0, 0.25 * (somToca(u.xy + vec2(x, 0.4 * x), z) + somToca(u.xy + vec2(-x, -0.4 * x), z) + somToca(u.xy + vec2(-0.4 * x, x), z) + somToca(u.xy + vec2(0.4 * x, -x), z)), en);
#endif
}
/** LA SOMBRA DE LAS NUBES (FCA 28-dic, #222): desde este punto hacia la luz, cuánta nube hay. Se lee en la misma cúpula que se ve en el cielo, así la sombra es la de esa nube */
uniform float uNubS, uNubH, uNubK; uniform vec2 uNubL; uniform sampler2D tNubA, tNubB;
float nublado(vec3 P) {
#ifdef PF_FONDO
  return 1.0;
#else
  if (uNubS < 0.004) return 1.0; vec2 X = P.xz + uNubL; vec3 d = normalize(vec3(X.x, uNubH, X.y)); vec2 c = d.xz / (1.0 + d.y) * 0.5 + 0.5;
  return 1.0 - uNubS * smoothstep(0.12, 0.85, mix(texture2D(tNubA, c).a, texture2D(tNubB, c).a, uNubK));
#endif
}
float sombra(vec3 P) { return sombraA(P) * nublado(P); }
float sombraV(vec3 P) { return sombraVA(P) * nublado(P); }
/** la sombra es de la luz que manda: x = al sol, y = a la luna */
vec2 aCual(float s) { return uSomLuna > 0.5 ? vec2(1.0, s) : vec2(s, 1.0); }
`;
const LADO = 50, HONDO = 90;
/** cuánto manda una luz sobre la otra: cuando el sol y la luna empatan (al atardecer y al amanecer) no hay sombra, y crece a medida que una gana. Sin esto la sombra de la luna aparecía entera de golpe */
const manda = (s: number, l: number) => Math.min(1, Math.abs(s - l) / Math.max(s, l, 1e-4) / .4);
export class Sombra {
  /** los uniformes que comparte todo el que recibe */
  U: any = { uSombra: { value: 0 }, uSomLuna: { value: 0 }, uSomPx: { value: 1 / 1024 }, uSomFino: { value: 1 }, uSomM: { value: new THREE.Matrix4() }, tSombra: { value: null }, uNubS: { value: 0 }, uNubH: { value: 40 }, uNubK: { value: 0 }, uNubL: { value: new THREE.Vector2() }, tNubA: { value: null }, tNubB: { value: null } };
  private sin: boolean = null; private rt: any = null; private lado = 0; private E = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-LADO / 2, LADO / 2, LADO / 2, -LADO / 2, 0, HONDO); private G = new Map<any, any>(); private vez = 0; hechos = 0; private L = new THREE.Vector3(); private era = -1;
  private armar(n: number) {
    if (this.lado == n) return; this.lado = n; if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); } const d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: false, depthTexture: d } as any); this.U.tSombra.value = d; this.U.uSomPx.value = 1 / n; this.vez = 0;
  }
  /** el doble de una malla: misma geometría y mismos números, sólo la distancia */
  private doble(o: any): any {
    let g = this.G.get(o); if (g) return g; const m = o.material; g = new THREE.Mesh(o.geometry, new THREE.ShaderMaterial({ defines: { PF_FONDO: 1 }, vertexShader: m.vertexShader, fragmentShader: "void main(){gl_FragColor=vec4(1.);}", uniforms: m.uniforms, side: THREE.DoubleSide, blending: THREE.NoBlending, colorWrite: false } as any));
    g.frustumCulled = false; g.matrixAutoUpdate = false; this.G.set(o, g); this.E.add(g); return g;
  }
  /** cada cuadro, después de hacer las nubes. `cuanto` = `nubes_sombra`; `C` = la cúpula: dos texturas y el fundido entre ellas */
  nubes(e: any, cuanto: number, C: any) {
    const U = this.U, s = e.sol.col.value, l = e.luna.col.value, luna = l.r > s.r, L = (luna ? e.luna : e.sol).dir.value, k = C ? Math.max(0, Math.min(1, cuanto)) * C.va * Math.max(0, Math.min(1, (L.y - .05) / .15)) * manda(s.r, l.r) : 0;
    U.uNubS.value = k; if (k < .004) return; U.tNubA.value = C.a; U.tNubB.value = C.b; U.uNubK.value = C.k; U.uNubL.value.set(L.x, L.z).multiplyScalar(U.uNubH.value / Math.max(.2, L.y)); if (U.uSombra.value < .004) U.uSomLuna.value = luna ? 1 : 0;
  }
  /** con sombras hay más contraste: el sol da más y el aire un poco menos. Después de que el cielo puso la luz del cuadro */
  luz(e: any) { const k = this.U.uSombra.value; if (k > 0) { e.sol.col.value.multiplyScalar(1 + .32 * k); e.luna.col.value.multiplyScalar(1 + .32 * k); e.ambiente.value.multiplyScalar(1 - .08 * k); } }
  /** suelta los dobles de lo que ya no está */
  private limpiar(hay: Set<any>) { this.G.forEach((g, o) => { if (!hay.has(o)) { g.material.dispose(); this.E.remove(g); this.G.delete(o); } }); }
  /** cada cuadro, antes de dibujar. `M` = las plantas del vivero · `cuanto` = `sombras` · `cada` = cada cuántos cuadros se rehace · `fino` = nueve lecturas por punto y todas las hojas; si no (casco), cuatro, y en el mapa la mitad de las hojas, más grandes */
  cuadro(R: any, M: any[], cam: any, e: any, cuanto: number, n: number, cada: number, fino = true) {
    this.U.uSomFino.value = fino ? 1 : 0;
    if (this.sin === null) this.sin = !(R.capabilities.isWebGL2 || R.extensions.get("WEBGL_depth_texture")); if (this.sin) cuanto = 0; // hay Safari que no sabe guardar la distancia: ahí el bosque va sin sombra, en vez de todo oscuro y con errores
    const s = e.sol.col.value, l = e.luna.col.value, luna = l.r > s.r, L = (luna ? e.luna : e.sol).dir.value, U = this.U, k = Math.max(0, Math.min(1, cuanto)) * Math.max(0, Math.min(1, (L.y - .05) / .12)) * manda(s.r, l.r);
    if (k < .004) { U.uSombra.value = 0; this.era = -1; if (cuanto <= 0 && this.rt) { this.limpiar(new Set()); this.rt.depthTexture.dispose(); this.rt.dispose(); this.rt = null; this.lado = 0; U.tSombra.value = null; } return; }
    this.armar(n); U.uSombra.value = k; if (this.era != +luna) { this.era = +luna; this.vez = 0; } if (this.vez++ % Math.max(1, cada)) return; U.uSomLuna.value = luna ? 1 : 0;
    // el cuadrado sigue a quien mira, un poco adelante, y avanza de a un punto entero: quieto no titila
    const v = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); v.y = 0; if (v.lengthSq() > 1e-4) v.normalize(); const c = this.cam, p = cam.position.clone().addScaledVector(v, LADO * .3); p.y -= 1.5 + (e.alto || 0); if (this.L.distanceToSquared(L) > 2e-6) this.L.copy(L);
    c.position.set(0, 0, 0); c.up.set(0, 1, 0); if (this.L.y > .995) c.up.set(1, 0, 0); c.lookAt(-this.L.x, -this.L.y, -this.L.z); const q = p.applyQuaternion(c.quaternion.clone().inverse()), t = LADO / n; q.x = Math.round(q.x / t) * t; q.y = Math.round(q.y / t) * t; q.z += HONDO / 2; c.position.copy(q.applyQuaternion(c.quaternion)); c.updateMatrixWorld(true); c.matrixWorldInverse.getInverse(c.matrixWorld); U.uSomM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const hay = new Set<any>(), D = p.set(0, 0, 0); let cuantos = 0; this.G.forEach((g) => g.visible = false);
    for (const m of M) {
      const o = m.o, S = o.userData.solido, F: any[] = m.hojas ? m.hojas.grupo.children : [], A: any[] = o.userData.aereas ? [o.userData.aereas.children[0]] : []; for (const x of A) hay.add(x); if (S) hay.add(S); for (const x of F) hay.add(x); if (!S || !S.visible) continue;
      D.set(m.dir.x, m.dir.y, m.dir.z).applyMatrix4(c.matrixWorldInverse); const r = LADO / 2 + (m.radio || 6); if (Math.abs(D.x) > r || Math.abs(D.y) > r) continue;   // éste no llega a dar sombra acá
      o.updateMatrixWorld(true); for (const x of [S].concat(A, m.hojas && m.hojas.grupo.visible ? F : [])) { const g = this.doble(x); const nt = !fino && x === S && m.e.tubos ? m.e.tubos.indexOf(x.geometry) : -1; g.geometry = nt < 0 || nt > 7 ? x.geometry : m.e.tubos[4 + Math.max(1, nt % 4)]; g.matrix.copy(x.matrixWorld); g.matrixWorldNeedsUpdate = true; g.visible = true; cuantos++; }
    }
    this.limpiar(hay); this.hechos = cuantos; const antes = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; const menos: any[] = []; if (!fino) for (const m of M) if (m.hojas && m.hojas.grupo.visible) for (const x of m.hojas.grupo.children) { const g = x.geometry, u = x.material.uniforms.uHoja, c0 = g.maxInstancedCount; if (!(c0 > 600)) continue; menos.push([g, c0, u, u.value]); g.maxInstancedCount = c0 >> 1; u.value *= 1.38; }
    try { R.setRenderTarget(this.rt); R.clear(true, true, false); R.render(this.E, c); } finally { for (const q of menos) { q[0].maxInstancedCount = q[1]; q[2].value = q[3]; } R.setRenderTarget(antes); R.autoClear = ac; }
  }
}
