import * as THREE from "three";
import { adentro } from "../../app/mo-cuarto";
/**
 * EL CUARTO COMO NAVE DE VIDRIO (FCA #225, 28-dic-2026: «que todas las paredes sean como de vidrio… como si el departamento esté en el medio del bosque… como una especie de nave que después se pueda mover»).
 * El bosque se dibuja entero y a tamaño real, como cuando se camina por él, en la sesión que deja ver la habitación. Encima va lo que el casco escaneó:
 *  · paredes, puertas, ventanas y techo son VIDRIO: dejan el bosque como está, con sus marcos;
 *  · piso y muebles son HUECO: ahí se borra lo dibujado y se ve lo de verdad. Un mueble del que sólo se conoce la tapa se prolonga hasta el piso.
 * Por seguridad, al arrimarse a una pared vuelve a verse la pared. Lo que el casco no escaneó queda tapado por el bosque.
 * Todo cuelga del lugar donde está parada la persona (`vr.rig`): cuando la nave avanza, los muebles no se corren.
 */
// la profundidad va comprimida bien adelante: la nave se ordena entre sus partes, y siempre queda delante del bosque
const VS = `attribute float aS; varying vec3 w; varying vec3 n; varying float s; void main() { s = aS; vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * q; gl_Position.z = (-1.0 + 0.05 * (gl_Position.z / gl_Position.w + 1.0) - BIAS) * gl_Position.w; }`;
const VIDRIO = `precision highp float; varying vec3 w; varying vec3 n; void main() { vec3 v = cameraPosition - w; float l = length(v), r = 1.0 - smoothstep(0.35, 0.90, l), f = pow(1.0 - abs(dot(normalize(n), v / l)), 3.0); gl_FragColor = vec4(vec3(0.10, 0.17, 0.17) * f * 0.6 * (1.0 - r), r); }`;
const HUECO = `precision highp float; void main() { gl_FragColor = vec4(0.0); }`;
/* LO TAPADO NO SE DIBUJA: antes que el bosque se anota la distancia del piso y los muebles, y la placa saltea lo que queda detrás (en la PC, 17 % menos de trabajo mirando al frente y 42 % mirando al piso).
   Lo que se ve a través de otra pared no se anota: ahí el vidrio muestra bosque. uM = las paredes vistas desde arriba */
const PAREDES = 24;
const ANTES_VS = `varying vec3 l; varying vec3 o; void main() { l = position; o = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position.z = (-1.0 + 0.05 * (gl_Position.z / gl_Position.w + 1.0)) * gl_Position.w; }`;
const ANTES_FS = `precision highp float; varying vec3 l; varying vec3 o; uniform vec4 uM[${PAREDES}]; uniform float uN;
float c2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
void main() { vec2 a = o.xz, d = (l.xz - a) * 1.03; for (int i = 0; i < ${PAREDES}; i++) { if (float(i) >= uN) break; vec2 p = uM[i].xy, e = uM[i].zw - p, q = p - a; float k = c2(d, e); if (abs(k) < 1e-6) continue; float t = c2(q, e) / k, u = c2(q, d) / k; if (t > 0.0 && t < 1.0 && u > -0.02 && u < 1.02) discard; } gl_FragColor = vec4(0.0); }`;
const MARCO = `precision highp float; varying vec3 w; varying float s; void main() { float a = abs(s), luz = 1.0 - smoothstep(0.0, 0.22, a); gl_FragColor = vec4(mix(vec3(0.045, 0.065, 0.072) * (1.3 - a), vec3(0.42, 0.86, 0.80), luz * 0.75), 1.0); }`;
/* LO QUE ESTÁ DE ESTE LADO DE LA PARED Y NO ES LA PARED (FCA #262): una persona, el gato, un mueble que no se escaneó. Donde el casco mide algo más cerca que el vidrio, se ve lo de verdad.
   Así la persona queda entera y no sólo donde detrás tiene un mueble. El margen crece con la distancia porque el casco mide peor lejos; el borde se promedia entre cuatro puntos. */
const VIVO_VS = VS.replace("BIAS", "0.00003").replace("varying vec3 w;", "varying vec3 w; varying vec4 d; uniform mat4 uD;").replace("s = aS;", "s = aS; d = uD * vec4(position, 1.0);");
const VIVO_FS = `precision highp float; precision highp sampler2DArray; varying vec4 d; uniform sampler2DArray uT; uniform float uCapa; uniform vec3 uK; uniform vec2 uL;
float de(vec2 u, float pared, float m) { float r = texture(uT, vec3(u, uCapa)).r; if (r <= 0.0 || r >= 1.0 && uK.x > 0.0) return 0.0; float z = uK.x > 0.0 ? (uK.y > 0.0 ? uK.x * uK.y / (uK.y - r * (uK.y - uK.x)) : uK.x / (1.0 - r)) : r * uK.z; return smoothstep(m, m * 1.5, pared - z); }
void main() { vec2 u = d.xy / d.w * 0.5 + 0.5; if (d.w <= 0.0 || any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) discard; float m = max(0.18, 0.08 * d.w); vec2 q = 0.5 / uL; float a = 0.25 * (de(u + q, d.w, m) + de(u - q, d.w, m) + de(u + vec2(q.x, -q.y), d.w, m) + de(u + vec2(-q.x, q.y), d.w, m)); a = smoothstep(0.2, 0.8, a); if (a < 0.01) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`;
const ANCHO = .022, SOBRE: any = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const deNave = (fs: string, bias: string, mezcla: any) => new THREE.ShaderMaterial({ vertexShader: VS.replace("BIAS", bias), fragmentShader: fs, side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: true, ...mezcla }), deAntes = (W: any[], n: number) => new THREE.ShaderMaterial({ vertexShader: ANTES_VS, fragmentShader: ANTES_FS, uniforms: { uM: { value: W }, uN: { value: n } }, side: THREE.DoubleSide, colorWrite: false, depthTest: true, depthWrite: true });
/** uno de cada, para compilarlos antes de entrar */
export const materialesNave = () => [deNave(VIDRIO, "0.0", SOBRE), deNave(MARCO, "0.00002", { blending: THREE.NoBlending }), deNave(HUECO, "0.00001", { blending: THREE.NoBlending }), deAntes(Array.from({ length: PAREDES }, () => new THREE.Vector4()), 0)];
export class Nave {
  va = false; private G: any = null; private L: any[] = []; private clave = "";
  /** LA CASA ES UNA SOLA NAVE (FCA #273: «no tiene noción de el departamento completo como nave»): donde hay una puerta o una ventana, el vidrio de la pared se recorta. Por ahí se ven el piso y los muebles de verdad del otro cuarto.
   *  `p` = la pared · `O` = puertas y ventanas. Devuelve los rectángulos a recortar, en las medidas de la pared: [x0, y0, x1, y1] */
  private vanos(p: any, O: any[]): number[][] {
    const I = new THREE.Matrix4().getInverse(new THREE.Matrix4().fromArray(p.m)), X = p.P.map((q: number[]) => q[0]), Y = p.P.map((q: number[]) => q[1]), e = .01, a = Math.min(...X) + e, b = Math.max(...X) - e, c = Math.min(...Y) + e, d = Math.max(...Y) - e; let R: number[][] = [];
    for (const o of O) {
      const M = I.clone().multiply(new THREE.Matrix4().fromArray(o.m)), Q = o.P.map((q: number[]) => new THREE.Vector3(q[0], 0, q[1]).applyMatrix4(M)); if (Q.some((q: any) => Math.abs(q.y) > .35)) continue;   // de otra pared, o de una que la cruza
      let r = [Math.max(a, Math.min(...Q.map((q: any) => q.x))), Math.max(c, Math.min(...Q.map((q: any) => q.z))), Math.min(b, Math.max(...Q.map((q: any) => q.x))), Math.min(d, Math.max(...Q.map((q: any) => q.z)))]; if (r[2] - r[0] < .15 || r[3] - r[1] < .15) continue;
      R = R.filter((q) => { const pisa = q[0] <= r[2] + e && r[0] <= q[2] + e && q[1] <= r[3] + e && r[1] <= q[3] + e; if (pisa) r = [Math.min(q[0], r[0]), Math.min(q[1], r[1]), Math.max(q[2], r[2]), Math.max(q[3], r[3])]; return !pisa; }); R.push(r);   // la misma puerta suele venir dos veces, una por cuarto
    }
    return R;
  }
  /** qué se arma con cada parte que leyó el casco */
  private armar(c: any) {
    const V: number[] = [], E: number[] = [], H: number[] = [], M: number[] = [], S: number[] = [], W: any[] = [], v3 = (m: number[], x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(new THREE.Matrix4().fromArray(m)), pon = (A: number[], ...q: any[]) => { for (const p of q) A.push(p.x, p.y, p.z); };
    const L = c.planos.map((p: any) => ({ l: ("" + (p.q.semanticLabel || "")).toLowerCase(), v: p.q.orientation == "vertical", m: p.m, P: Array.from(p.q.polygon as any[]).map((q: any) => [q.x, q.z]) })).filter((p: any) => p.P.length > 2), pisos = L.filter((p: any) => p.l == "floor").map((p: any) => p.m[13]), suelo = pisos.length ? Math.min(...pisos) : 0, O = L.filter((p: any) => p.l == "door" || p.l == "window");
    for (const p of L) {
      const cara = p.l == "wall" || p.l == "ceiling" || (!p.l && (p.v || p.m[13] > 1.9)), hueco = !p.v && !cara, Q = p.P.map((q: number[]) => v3(p.m, q[0], 0, q[1])), T = THREE.ShapeUtils.triangulateShape(p.P.map((q: number[]) => new THREE.Vector2(q[0], q[1])), []);
      if (cara && p.v) { let a = Q[0], b = Q[0], m = -1; for (const x of Q) for (const y of Q) { const l = Math.hypot(x.x - y.x, x.z - y.z); if (l > m) { m = l; a = x; b = y; } } W.push(new THREE.Vector4(a.x, a.z, b.x, b.z)); }
      if (cara) for (const t of T) pon(E, Q[t[0]], Q[t[1]], Q[t[2]]);   // la pared entera, sin sus vanos: por la ventana también pasa alguien
      const N = cara && p.v && O.length ? this.vanos(p, O) : []; if (N.length) {
        const v2 = (x: number, y: number) => new THREE.Vector2(x, y), F = p.P.map((q: number[]) => v2(q[0], q[1])), K = N.map((r) => [v2(r[0], r[1]), v2(r[2], r[1]), v2(r[2], r[3]), v2(r[0], r[3])]); if (THREE.ShapeUtils.isClockWise(F)) F.reverse(); for (const k of K) if (!THREE.ShapeUtils.isClockWise(k)) k.reverse();
        const Z = [].concat(F, ...K).map((q: any) => v3(p.m, q.x, 0, q.y)); for (const t of THREE.ShapeUtils.triangulateShape(F, K)) pon(V, Z[t[0]], Z[t[1]], Z[t[2]]);
      } else if (cara || hueco) for (const t of T) pon(cara ? V : H, Q[t[0]], Q[t[1]], Q[t[2]]);
      if (hueco && p.l != "floor" && p.m[13] > suelo + .1) Q.forEach((a: any, i: number) => { const b = Q[(i + 1) % Q.length], a0 = a.clone().setY(suelo), b0 = b.clone().setY(suelo); pon(H, a, b, a0, b, b0, a0); });
      if (cara || p.l == "door" || p.l == "window") {   // el marco: una barra a cada lado del borde
        const ce = Q.reduce((s: any, q: any) => s.add(q), new THREE.Vector3()).multiplyScalar(1 / Q.length); Q.forEach((a: any, i: number) => { const b = Q[(i + 1) % Q.length], d = b.clone().sub(a), l = d.length(); if (l < .02) return; d.divideScalar(l); const e = ce.clone().sub(a); e.addScaledVector(d, -e.dot(d)).normalize().multiplyScalar(ANCHO); const a1 = a.clone().sub(e), a2 = a.clone().add(e), b1 = b.clone().sub(e), b2 = b.clone().add(e); pon(M, a1, b1, a2, b1, b2, a2); S.push(-1, -1, 1, -1, 1, 1); });
      }
    }
    for (const p of c.mallas) { const l = ("" + (p.q.semanticLabel || "")).toLowerCase(), I = p.q.indices, X = p.q.vertices; if (!I || !X || !l || /global|wall|ceiling|floor|door|window/.test(l)) continue; for (let i = 0; i < I.length; i++) { const k = I[i] * 3; pon(H, v3(p.m, X[k], X[k + 1], X[k + 2])); } }
    return { V, E, H, M, S, W };
  }
  private malla(A: number[], S: number[], fs: string, bias: string, orden: number, mezcla: any) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(A), 3)); g.setAttribute("aS", new THREE.BufferAttribute(S ? new Float32Array(S) : new Float32Array(A.length / 3), 1)); g.computeVertexNormals();
    const o: any = new THREE.Mesh(g, deNave(fs, bias, mezcla)); o.frustumCulled = false; o.renderOrder = orden; this.G.add(o); this.L.push(o);
  }
  /** cada cuadro. `crudo` = lo que lee el casco ahora */
  cuadro(vr: any) {
    const c = this.va && vr && vr.real ? vr.crudo : null; if (vr) vr.usaVivo = !!c && vr.personas; if (this.delante) this.delante.visible = !!(vr && vr.vivo && vr.vivo.hay); if (!c || !c.planos.length) { if (this.G) this.G.visible = false; return; } if (!this.G) { this.G = new THREE.Group(); this.G.name = "nave"; } if (this.G.parent != vr.rig) vr.rig.add(this.G); this.G.visible = true;
    const k = c.planos.map((p: any) => p.q.semanticLabel + [0, 2, 12, 13, 14].map((i) => Math.round(p.m[i] * 50)).join() + (p.q.polygon.length || 0)).join(";") + c.mallas.length; if (k == this.clave) return; this.clave = k; this.vaciar(); const { V, E, H, M, S, W } = this.armar(c);
    // primero el vidrio, que anota su distancia; después lo que está de este lado: los muebles de otro cuarto no agujerean la pared
    if (V.length) this.malla(V, null, VIDRIO, "0.0", 14, SOBRE);
    if (M.length) this.malla(M, S, MARCO, "0.00002", 14.2, { blending: THREE.NoBlending }); if (H.length) { this.malla(H, null, HUECO, "0.00001", 14.4, { blending: THREE.NoBlending }); this.antes(this.L[this.L.length - 1], W); }
    if (E.length && vr.vivo) this.vivo(E);
  }
  /** la misma forma que los huecos, sin color y antes que todo. Con más paredes de las que entran, no se usa: se ve igual, sólo cuesta más */
  private antes(hueco: any, W: any[]) {
    if (W.length > PAREDES) return; const n = W.length; while (W.length < PAREDES) W.push(new THREE.Vector4());
    const o: any = new THREE.Mesh(hueco.geometry, deAntes(W, n)); o.frustumCulled = false; o.renderOrder = -5000; o.name = "antes"; this.G.add(o); this.previo = o;
  }
  /** las paredes enteras, después de los marcos: borra el bosque donde el casco ve algo delante */
  private vivo(E: number[]) {
    const U = { uD: { value: new THREE.Matrix4() }, uT: { value: null as any }, uCapa: { value: 0 }, uK: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector2(1, 1) } }, m: any = new THREE.ShaderMaterial({ vertexShader: VIVO_VS, fragmentShader: VIVO_FS, uniforms: U, side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: false, ...SOBRE });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(E), 3)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(E.length / 3), 1)); g.computeVertexNormals(); const o: any = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 14.6; o.name = "vivo"; o.visible = false; this.G.add(o); this.L.push(o); this.delante = o;
    o.onBeforeRender = (_R: any, _s: any, c: any) => { const V = (window as any).moSalidaVR.vivo; if (!V) return; const i = c.viewport && c.viewport.x > 0 ? 1 : 0; U.uD.value = V.mira[i]; U.uCapa.value = V.capa[i]; U.uK.value = V.clave; U.uL.value = V.lado; U.uT.value = V.textura; m.uniformsNeedUpdate = true; };
  }
  delante: any = null;
  previo: any = null;
  private vaciar() { if (this.previo) { this.G.remove(this.previo); this.previo.material.dispose(); this.previo = null; } this.delante = null; for (const o of this.L) { this.G.remove(o); o.geometry.dispose(); o.material.dispose(); } this.L = []; }
  /** los rincones de los cuartos y su medio, en el bosque, con la nave en (x, z) y girada `g` */
  planta(C: any[], x: number, z: number, g: number): number[][][] { const c = Math.cos(g), s = Math.sin(g); return C.filter((q) => q.P).map((q) => q.P.concat([[q.x, q.z]]).map((p: number[]) => [x + p[0] * c + p[1] * s, z + p[1] * c - p[0] * s])); }
  /** dónde posarse cerca de (x, z): el lugar más cercano donde ningún tronco quede adentro */
  posar(C: any[], T: any[], x: number, z: number, g: number): number[] {
    const libre = (X: number, Z: number) => { let m = 9; for (const P of this.planta(C, X, Z, g)) { const Q = P.slice(0, -1); for (const o of T) if (o.A) { if (adentro(o.x, o.z, Q)) return -1; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((o.x - a[0]) * dx + (o.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(o.x - a[0] - dx * t, o.z - a[1] - dz * t) - o.A.radio * 1.8); } } } return m; };
    let mejor = [x, z], v = -1e9; for (let r = 0; r <= 22; r += .8) for (let i = 0; i < (r ? 24 : 1); i++) { const X = x + r * Math.cos(i * Math.PI / 12), Z = z + r * Math.sin(i * Math.PI / 12); if (Math.hypot(X, Z) > 32) continue; const l = Math.min(1.2, libre(X, Z)) * 10 - r * .25; if (l > v) { v = l; mejor = [X, Z]; } } return mejor;
  }
}
