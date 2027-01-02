/**
 * EL CORTE DE UNA RAMA: un anillo por año (FCA #416: el historial año a año de las ramas; tarea #1279).
 * `anios` = [[año, entregas, líneas], …], del más viejo al más nuevo: el primero es el centro, el último toca la corteza.
 * El ancho del anillo sale de las líneas de código tocadas (raíz cuadrada: un año con cien veces más no se come a los demás). Un año sin cambios es una línea fina y oscura: la rama estuvo dormida.
 * No se compara una rama con otra por su tamaño: cada corte llena su círculo. Lo que se lee es cuándo creció.
 */
export type Anio = [number, number, number];
/** el radio de afuera de cada anillo, de 0 a 1 */
export function radios(A: Anio[]): number[] {
  const g = A.map((a) => a[2] > 0 ? .25 + Math.sqrt(a[2]) / Math.sqrt(Math.max(...A.map((b) => b[2]))) : .07), t = g.reduce((s, x) => s + x, 0) || 1; let s = 0; return g.map((x) => (s += x) / t);
}
const mil = (n: number) => ("" + n).replace(/\B(?=(\d{3})+$)/g, ".");
/** lo mismo, en palabras: para la ficha y para quien no ve el dibujo */
export function decir(A: Anio[]): string {
  const V = A.filter((a) => a[2] > 0); if (!V.length) return "Sin cambios propios"; const m = V.reduce((x, y) => y[2] > x[2] ? y : x), d = A.length - V.length;
  return "El año que más creció: " + m[0] + ", con " + mil(m[2]) + " líneas" + (d ? ". Dormida " + (d == 1 ? "un año" : d + " años") : "");
}
export function corte(A: Anio[], lado = 420): HTMLCanvasElement {
  const cv = document.createElement("canvas"), c = cv.getContext("2d"), W = cv.width = Math.round(lado * 1.5), H = cv.height = lado, X = H / 2, Y = H / 2, R = H * .44, r = radios(A), n = A.length;
  const borde = (k: number, x: number) => { c.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, w = 1 + (.022 * Math.sin(a * 2 + k * .15) + .014 * Math.sin(a * 3 + 1.7 + k * .2) + .007 * Math.sin(a * 7 + k * .3)) * (.4 + .6 * x), q = x * R * w; c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } c.closePath(); };
  borde(n, 1.1); c.fillStyle = "#3a2417"; c.fill(); borde(n + .4, 1.05); c.fillStyle = "#5d3b24"; c.fill();   // la corteza
  for (let i = n - 1; i >= 0; i--) {   // de afuera hacia adentro: cada uno tapa al de atrás
    const sin = !(A[i][2] > 0), g = c.createRadialGradient(X, Y, (i ? r[i - 1] : 0) * R, X, Y, r[i] * R); borde(i, r[i]);
    if (sin) c.fillStyle = "#4a2d1a"; else { g.addColorStop(0, "#edc893"); g.addColorStop(.7, "#d9a566"); g.addColorStop(1, "#8f5a2e"); c.fillStyle = g; } c.fill();
    c.strokeStyle = "rgba(70,40,20,.75)"; c.lineWidth = 1.5; c.stroke();
  }
  c.font = "500 " + Math.round(H * .062) + "px system-ui, 'DejaVu Sans', sans-serif"; c.textBaseline = "middle"; c.textAlign = "left"; const alto = H * .078, x1 = H * 1.03, mayor = A.reduce((a, b, i) => b[2] > A[a][2] ? i : a, 0);
  // los años, a la derecha: el más nuevo arriba. Cada uno con una línea hasta su anillo
  const paso = Math.max(1, Math.ceil(n / 13)); let L = A.map((_, i) => i).filter((i) => i == 0 || i == n - 1 || i == mayor || i % paso == 0); L = L.filter((i, k) => i == 0 || i == n - 1 || i == mayor || !(L[k + 1] == mayor || L[k + 1] == n - 1) || paso == 1); const y0 = Y - (L.length - 1) * alto / 2;
  L.reverse().forEach((i, k) => {
    const y = y0 + k * alto, q = (r[i] + (i ? r[i - 1] : 0)) / 2 * R, a = L.length > 1 ? -.95 + 1.9 * k / (L.length - 1) : 0, px = X + Math.cos(a) * q, py = Y + Math.sin(a) * q, luz = i == mayor ? "#8ff0d8" : A[i][2] > 0 ? "#d6efe9" : "#8ba5a3";
    c.strokeStyle = luz; c.globalAlpha = .7; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px, py); c.lineTo(x1 - H * .05, y); c.lineTo(x1 - 6, y); c.stroke(); c.globalAlpha = 1; c.fillStyle = luz; c.beginPath(); c.arc(px, py, 3, 0, 7); c.fill(); c.fillText(A[i][0] + (A[i][2] > 0 ? "" : " · dormida"), x1, y);
  });
  return cv;
}
