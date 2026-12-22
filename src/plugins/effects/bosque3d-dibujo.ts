// @ts-nocheck
/* tslint:disable */
/**
 * De una viñeta a UN solo recorrido cerrado, listo para sumar armónicos. Función pura y AUTOCONTENIDA (se manda entera a un worker: no usar nada de afuera, NI for…of / spread / destructuring: el compilador los reescribe con ayudantes externos).
 * bordes de la imagen suavizada (se borra la textura, quedan las formas) → trazos → un recorrido que los visita por cercanía → 4096 puntos parejos con su color.
 * Devuelve { w, h, p: [x, y…], s: "0/1" = salto entre trazos, c: [r, g, b…] cada 16 puntos }, o null si la imagen no tiene formas. Sin IA. (Primera versión, con OpenCV: .roots/moldeolab/vibracion/forma.py)
 */
export function dibujoDe(px, w, h) {
  const n = w * h, N = 4096; let a = new Float32Array(n * 3), b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = px[i * 4 + 3] / 255; for (let q = 0; q < 3; q++) a[i * 3 + q] = px[i * 4 + q] * k; }
  const rgb = a.slice();
  for (let it = 0; it < 3; it++) {   // suavizado que respeta los bordes: sólo promedia vecinos de color parecido
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3, r = a[i], g = a[i + 1], z = a[i + 2]; let R = 0, G = 0, B = 0, S = 0;
      for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) { const j = (v * w + u) * 3, dr = a[j] - r, dg = a[j + 1] - g, db = a[j + 2] - z, k = 1 / (1 + Math.pow((dr * dr + dg * dg + db * db) / 1600, 2)); R += a[j] * k; G += a[j + 1] * k; B += a[j + 2] * k; S += k; }
      b[i] = R / S; b[i + 1] = G / S; b[i + 2] = B / S;
    }
    const t = a; a = b; b = t;
  }
  // gradiente en luz y en dos ejes de color; se queda con el más fuerte
  const M = new Float32Array(n), D = new Uint8Array(n), C = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) { const r = a[i * 3], g = a[i * 3 + 1], z = a[i * 3 + 2]; C[0][i] = .3 * r + .59 * g + .11 * z; C[1][i] = (r - g) * .75; C[2][i] = (.5 * (r + g) - z) * .6; }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; let m = 0, gx = 0, gy = 0;
    for (let q = 0; q < 3; q++) { const c = C[q], X = c[i - w + 1] + 2 * c[i + 1] + c[i + w + 1] - c[i - w - 1] - 2 * c[i - 1] - c[i + w - 1], Y = c[i + w - 1] + 2 * c[i + w] + c[i + w + 1] - c[i - w - 1] - 2 * c[i - w] - c[i - w + 1], l = X * X + Y * Y; if (l > m) { m = l; gx = X; gy = Y; } }
    M[i] = Math.sqrt(m); D[i] = Math.round((Math.atan2(gy, gx) + Math.PI) / (Math.PI / 4)) % 4; }
  const paso = [1, w + 1, w, w - 1], E = new Uint8Array(n), pila = [], borde = 3;
  // umbral según la imagen: una viñeta suave también tiene sus líneas
  const muestra = []; for (let i = 0; i < n; i += 5) if (M[i] > 4) muestra.push(M[i]); if (muestra.length < 40) return null; muestra.sort((p, q) => p - q); const alto = Math.max(24, Math.min(95, muestra[Math.floor(muestra.length * .82)])), bajo = alto * .4;
  for (let y = borde; y < h - borde; y++) for (let x = borde; x < w - borde; x++) { const i = y * w + x, d = paso[D[i]]; if (M[i] > bajo && M[i] >= M[i - d] && M[i] > M[i + d]) { E[i] = 1; if (M[i] > alto) pila.push(i); } }
  const V = [1, w, -1, -w, w + 1, w - 1, -w + 1, -w - 1], F = new Uint8Array(n); for (let q = 0; q < pila.length; q++) F[pila[q]] = 1;
  while (pila.length) { const i = pila.pop(); for (let q = 0; q < 8; q++) { const e = i + V[q]; if (E[e] && !F[e]) { F[e] = 1; pila.push(e); } } }
  // trazos: se siguen de punta a punta, prefiriendo no doblar; se unen a través de cortes chicos
  const grado = (i) => { let k = 0; for (let q = 0; q < 8; q++) k += F[i + V[q]]; return k; }, T = [], ini = []; for (let i = 0; i < n; i++) if (F[i]) ini.push(i); ini.sort((p, q) => (grado(p) == 1 ? 0 : 1) - (grado(q) == 1 ? 0 : 1) || p - q);
  for (let z = 0; z < ini.length; z++) { const s = ini[z]; if (!F[s]) continue; const t = [s]; F[s] = 0; let i = s, vx = 0, vy = 0;
    for (;;) { let m = -9, e = -1; const x = i % w, y = (i - x) / w;
      for (let R = 1; R <= 3 && e < 0; R++) for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { if (Math.max(Math.abs(u), Math.abs(v)) != R || x + u < 0 || x + u >= w || y + v < 0 || y + v >= h || !F[i + v * w + u]) continue; const l = Math.hypot(u, v), k = (u * vx + v * vy) / l; if (R > 1 && k < .6) continue; if (k - l * .2 > m) { m = k - l * .2; e = i + v * w + u; } }
      if (e < 0) break; const x2 = e % w, dx = x2 - x, dy = (e - x2) / w - y; vx = vx * .75 + dx * .25; vy = vy * .75 + dy * .25; const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l; F[e] = 0; i = e; t.push(e); }
    if (t.length >= Math.max(10, w * .022)) T.push(t); }
  if (!T.length) return null; T.sort((p, q) => q.length - p.length); let tot = 0, corte = 0; while (corte < T.length && tot < 13000) tot += T[corte++].length; T.length = corte;
  const X = (i) => i % w, Y = (i) => Math.floor(i / w), libre = T.map(() => true), P = [], J = []; let c = 0, inv = false, quedan = T.length; for (let k = 1; k < T.length; k++) if (X(T[k][0]) - Y(T[k][0]) < X(T[c][0]) - Y(T[c][0])) c = k;
  const suave = (t) => { const o = []; for (let k = 0; k < t.length; k++) { let x = 0, y = 0, q = 0; const r = Math.min(3, k, t.length - 1 - k); for (let j = -r; j <= r; j++) { x += X(t[k + j]); y += Y(t[k + j]); q++; } o.push(x / q, y / q); } return o; };
  for (;;) { libre[c] = false; quedan--; const o = suave(inv ? T[c].slice().reverse() : T[c]); for (let k = 0; k < o.length; k += 2) { P.push(o[k], o[k + 1]); J.push(k ? 0 : 1); } if (!quedan) break;
    const x = P[P.length - 2], y = P[P.length - 1]; let m = 1e9; for (let k = 0; k < T.length; k++) if (libre[k]) for (let e = 0; e < 2; e++) { const q = T[k][e ? T[k].length - 1 : 0], l = Math.hypot(X(q) - x, Y(q) - y); if (l < m) { m = l; c = k; inv = !!e; } } }
  P.push(P[0], P[1]); J.push(1); J[0] = 0; const L = [0]; for (let k = 1; k < J.length; k++) L.push(L[k - 1] + Math.hypot(P[2 * k] - P[2 * k - 2], P[2 * k + 1] - P[2 * k - 1]));
  const p = [], col = []; let s = "", k = 1; for (let i = 0; i < N; i++) { const u = i / N * L[L.length - 1]; while (k < L.length - 1 && L[k] < u) k++; const f = (u - L[k - 1]) / (L[k] - L[k - 1] || 1), x = P[2 * k - 2] + (P[2 * k] - P[2 * k - 2]) * f, y = P[2 * k - 1] + (P[2 * k + 1] - P[2 * k - 1]) * f; p.push(x, y); s += J[k] && L[k] - L[k - 1] > 2.5 ? "1" : "0";
    if (i % 16 == 0) for (let q = 0; q < 3; q++) { let z = 0, m = 0; for (let v = -2; v <= 2; v++) for (let g = -2; g <= 2; g++) { const e = Math.round(y) + v, r = Math.round(x) + g; if (e < 0 || r < 0 || e >= h || r >= w) continue; z += rgb[(e * w + r) * 3 + q]; m++; } col.push(m ? z / m : 0); } }
  return { w, h, p, s, c: col };
}
