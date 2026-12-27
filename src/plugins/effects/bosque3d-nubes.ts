import * as THREE from "three";
/**
 * LAS NUBES (FCA 27-dic-2026: «nubes en 2–3 capas con espesor y ruido interno»). Sólo en el cielo realista: es lo que ve el ojo.
 * El ruido se dibuja una sola vez en una textura que se repite sin costura; cada cuadro sólo se la lee. En el casco, calcularlo por punto sería lento.
 *  R = bultos (cúmulos) · G = detalle fino · B = vetas (cirros) · A = dónde hay nubes y dónde claros
 */
const N = 512;
function tabla(s: number): Float32Array { const T = new Float32Array(4096); let x = s * 7919 + 13; for (let i = 0; i < 4096; i++) { x = (x * 1103515245 + 12345) % 2147483648; T[i] = x / 2147483648; } return T; }
/** ruido suave que se repite cada `px` × `py` celdas */
function ruido(T: Float32Array, u: number, v: number, px: number, py: number): number {
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (x: number, y: number) => T[(((y % py + py) % py) * 71 + ((x % px + px) % px) * 13 + px * 5) & 4095];
  return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
}
let hecha: any = null, obra: any = null;
const bulto = (x: number) => 1 - Math.abs(2 * x - 1), yo = (x: number) => x;
const suma = (t: Float32Array, u: number, v: number, p: number, o: number, f: (x: number) => number, ex = 1) => { let s = 0, w = 0, k = 1; for (let i = 0; i < o; i++) { s += k * f(ruido(t, u * p * ex, v * p, p * ex, p)); w += k; k *= .52; p *= 2; } return s / w; };
/** la textura, de a pocas filas por cuadro (`ms` = cuánto puede tardar en éste): hacerla de una vez congelaría la imagen del casco. Devuelve null mientras no está */
export function texturaNubes(ms = 3): any {
  if (hecha) return hecha; if (!obra) obra = { y: 0, T: [1, 2, 3, 4].map(tabla), L: [0, 1, 2, 3].map(() => new Float32Array(N * N)) }; const T = obra.T, L = obra.L, t0 = performance.now();
  for (; obra.y < N; obra.y++) {
    if (performance.now() - t0 > ms) return null;
    for (let x = 0, y = obra.y; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x, tu = .05 * ruido(T[3], u * 4, v * 4, 4, 4), tv = .05 * ruido(T[2], u * 4, v * 4, 4, 4);
      L[0][i] = .55 * suma(T[0], u + tu, v + tv, 4, 5, yo) + .45 * suma(T[1], u + tv, v + tu, 6, 4, bulto); L[1][i] = suma(T[1], u, v, 12, 4, yo); L[2][i] = suma(T[2], u + tu * 1.6, v + tv, 3, 6, yo, 4); L[3][i] = suma(T[3], u + tu, v + tv, 2, 3, yo);
    }
  }
  const D = new Uint8Array(N * N * 4); for (let c = 0; c < 4; c++) { const q = L[c]; let a = 9, b = -9; for (let i = 0; i < N * N; i++) { if (q[i] < a) a = q[i]; if (q[i] > b) b = q[i]; } for (let i = 0; i < N * N; i++) D[i * 4 + c] = Math.round((q[i] - a) / (b - a) * 255); } obra = null;
  const x: any = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipMapLinearFilter; x.generateMipmaps = true; x.needsUpdate = true;
  const y: any = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); y.wrapS = y.wrapT = THREE.RepeatWrapping; y.magFilter = y.minFilter = THREE.LinearFilter; y.generateMipmaps = false; y.needsUpdate = true; x.nitida = y;   // para quien la lee dentro de un recorrido: ahí la placa elige mal el nivel y la devuelve borrosa
  return hecha = x;
}
/** va dentro del shader del cielo: `nubes(d, col)` devuelve el cielo con las tres capas encima. Necesita uSol, uLuna, uDia, uOcaso, t */
export const NUBES = `
uniform sampler2D tNubes, tCupA, tCupB; uniform float uNubes, uSopla, uVol, uCupK;
vec3 nubes(vec3 d, vec3 col, vec3 tono, float claro) {
  float lejos = smoothstep(0.015, 0.16, d.y); if (uNubes < 0.01 || lejos <= 0.0) return col;
  vec2 w = d.xz / (d.y + 0.10), v = vec2(uSopla, uSopla * 0.35), so = normalize(uSol.xz + 1e-4), lu = normalize(uLuna.xz + 1e-4);
  float cs = max(0.0, dot(d, uSol)), cl = max(0.0, dot(d, uLuna)), junto = max(0.0, dot(normalize(d.xz + 1e-4), so)), noche = 1.0 - uDia, sube = smoothstep(-0.10, 0.05, uSol.y);
  vec3 sombra = mix(vec3(0.010, 0.013, 0.022), vec3(0.34, 0.40, 0.49), uDia) + uOcaso * vec3(0.10, 0.05, 0.09), luzS = tono * (0.62 * uDia + 0.34 * uOcaso * (0.35 + junto)) * sube, luzL = vec3(0.30, 0.36, 0.46) * claro * noche * smoothstep(-0.03, 0.12, uLuna.y);
  vec3 borde = tono * pow(cs, 24.0) * 0.9 * max(uDia, uOcaso) * sube + vec3(0.42, 0.48, 0.58) * claro * noche * pow(cl, 40.0) * 0.8;   // contra la luz, el borde fino se enciende
  // 1 · cirros: vetas altas y finas
  float hilo = texture2D(tNubes, w * 0.045 + v * 0.10).b * 0.75 + texture2D(tNubes, w * 0.16 + v * 0.16).b * 0.25, ci = smoothstep(0.50, 0.95, hilo) * min(1.0, uNubes * 1.5) * 0.55;
  col = mix(col, sombra * 0.5 + luzS * 1.05 + uOcaso * vec3(0.30, 0.11, 0.10) + luzL * 0.35 + borde * 0.5, ci * lejos);
  // 2 · rebaño: capa media, de copos
  vec4 m = texture2D(tNubes, w * 0.11 + v * 0.30 + 0.37); float me = smoothstep(0.62, 0.95, m.g * 0.45 + m.r * 0.3 + texture2D(tNubes, w * 0.03 + v * 0.10 + 0.6).a * 0.45) * smoothstep(0.1, 0.7, uNubes) * 0.6;
  col = mix(col, sombra * 0.65 + luzS * 0.95 + uOcaso * vec3(0.26, 0.09, 0.07) + luzL * 0.3 + borde * 0.7, me * lejos);
  // 3 · cúmulos: la misma nube cortada a tres alturas (la de arriba, más chica) da el espesor; mirando un poco hacia el sol se sabe qué lado está en sombra
  vec3 sinVol = col; if (uVol > 0.001) { vec2 c = d.xz / (1.0 + d.y) * 0.5 + 0.5; vec4 q = mix(texture2D(tCupA, c), texture2D(tCupB, c), uCupK); sinVol = col * (1.0 - q.a) + q.rgb * 1.6; if (uVol > 0.999) return sinVol; }   // hechos de vóxeles (particlesfractal-volumen)
  float zona = texture2D(tNubes, w * 0.020 + v * 0.06).a, corte = 0.92 - 0.42 * uNubes - 0.30 * (zona - 0.5), T = 0.0, B = 0.0, fino = 0.65 * texture2D(tNubes, w * 0.34 + v * 1.3, -0.5).g + 0.35 * texture2D(tNubes, w * 0.95 + v * 2.1).g;
  for (int i = 0; i < 3; i++) { float h = float(i), n = texture2D(tNubes, w * (0.075 + 0.006 * h) + v * 0.42, -0.8).r + 0.24 * (fino - 0.5), c = smoothstep(corte + 0.055 * h, corte + 0.055 * h + 0.12, n); T += c * (1.0 - T) * (0.55 + 0.15 * h); B += c / 3.0; }
  vec2 hacia = mix(lu, so, step(-0.06, uSol.y)) * 0.022; float otro = texture2D(tNubes, w * 0.081 + v * 0.42 + hacia).r, aca = texture2D(tNubes, w * 0.081 + v * 0.42).r, cara = clamp(0.55 + (aca - otro) * 3.2 + (fino - 0.5) * 0.35 - 0.38 * B, 0.0, 1.0);
  return mix(mix(col, sombra * (1.0 - 0.35 * B) + (luzS * 1.15 + uOcaso * vec3(0.34, 0.10, 0.05) * junto + luzL * 0.6) * cara + borde * (1.0 - T) * 1.4, T * lejos), sinVol, uVol);
}`;
