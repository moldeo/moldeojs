/**
 * LEER EL CÓDIGO dentro del casco (FCA 26-dic-2026, #172: «quiero poder cliquear en .ts y poder ver el código. Quiero ver las funciones»).
 * Los .ts salen del mismo build que está corriendo (angular.json los copia a assets/fuente). Acá se busca una función y se la reparte en renglones para leer:
 * se cambian sólo los espacios y los cortes de renglón, nunca el código.
 */
const TRAIDO: any = {};
export function traer(archivo: string): Promise<string> {
  return TRAIDO[archivo] = TRAIDO[archivo] || fetch(new URL("assets/fuente/" + archivo, document.baseURI).href).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }).then((t) => t.replace(/\r/g, ""), (e) => { delete TRAIDO[archivo]; throw e; });
}
export interface Renglon { s: string; k: string; }   // k = de qué clase es cada letra: c comentario, t texto, p palabra del lenguaje, n número, f función, espacio = lo demás
const PAL = /^(const|let|var|function|return|if|else|for|while|do|new|class|export|import|from|private|public|static|of|in|this|try|catch|finally|throw|typeof|instanceof|break|continue|null|true|false|undefined|async|await|extends|interface|switch|case|default|uniform|attribute|varying|precision|highp|void|float|int|bool|vec2|vec3|vec4|mat3|mat4|sampler2D)$/;

/** corta el código en piezas: [texto, clase] */
function piezas(t: string): [string, string][] {
  const R: [string, string][] = []; let i = 0, antes = "";
  const pon = (n: number, k: string) => { const s = t.slice(i, i + n); R.push([s, k]); i += n; if (k != "c" && s.trim()) antes = s; };
  while (i < t.length) {
    const a = t[i], b = t[i + 1];
    if (a == "/" && b == "/") { const f = t.indexOf("\n", i); pon((f < 0 ? t.length : f) - i, "c"); }
    else if (a == "/" && b == "*") { const f = t.indexOf("*/", i + 2); pon((f < 0 ? t.length : f + 2) - i, "c"); }
    else if (a == '"' || a == "'") { let j = i + 1; while (j < t.length && t[j] != a) j += t[j] == "\\" ? 2 : 1; pon(j + 1 - i, "t"); }
    else if (a == "`") { let j = i + 1, h = 0; while (j < t.length && (t[j] != "`" || h)) { if (t[j] == "\\") j++; else if (t[j] == "$" && t[j + 1] == "{") h++; else if (t[j] == "}" && h) h--; j++; } pon(j + 1 - i, "t"); }
    else if (a == "/" && (!antes || /[(,=:\[!&|?{};+]$|^return$/.test(antes))) { let j = i + 1, d = false; while (j < t.length && (t[j] != "/" || d) && t[j] != "\n") { if (t[j] == "\\") j++; else if (t[j] == "[") d = true; else if (t[j] == "]") d = false; j++; } j++; while (/[a-z]/.test(t[j] || "")) j++; pon(j - i, "t"); }
    else if (/[A-Za-z_$]/.test(a)) { const m = /^[\w$]+/.exec(t.slice(i, i + 80))[0]; pon(m.length, PAL.test(m) ? "p" : /^\s*\(/.test(t.slice(i + m.length, i + m.length + 3)) ? "f" : " "); }
    else if (/\d/.test(a)) { const m = /^[\d.][\w.]*/.exec(t.slice(i, i + 40))[0]; pon(m.length, "n"); }
    else if (/\s/.test(a)) { const m = /^\s+/.exec(t.slice(i))[0]; pon(m.length, m.indexOf("\n") < 0 ? "_" : "/"); }
    else if (a == "=" && b == ">") pon(2, " "); else pon(1, " ");
  }
  return R;
}

/** el mismo código, un paso por renglón y con sangría; `ancho` en letras */
export function renglones(t: string, ancho: number): Renglon[] {
  const P = piezas(t), L: Renglon[] = [], pila: string[] = []; let s = "", k = "", hondo = 0, antes = "";
  const suelta = () => {
    let a = s.replace(/\s+$/, ""), b = k.slice(0, a.length), sg = hondo * 2; s = k = ""; if (!a) return;
    while (a) { const w = ancho - sg; if (a.length <= w) { L.push({ s: " ".repeat(sg) + a, k: " ".repeat(sg) + b }); break; }
      let c = a.lastIndexOf(" ", w); if (c < w * .4) c = Math.max(a.lastIndexOf(",", w - 1), a.lastIndexOf(".", w - 1)) + 1; if (c < w * .4) c = w; L.push({ s: " ".repeat(sg) + a.slice(0, c), k: " ".repeat(sg) + b.slice(0, c) }); const q = a.slice(c).length - a.slice(c).replace(/^ +/, "").length; a = a.slice(c + q); b = b.slice(c + q); sg = hondo * 2 + 4; }
  }, mas = (x: string, c: string) => { s += x; k += c.repeat(x.length); }, sigue = (i: number) => { let j = i + 1; while (P[j] && (P[j][1] == "_" || P[j][1] == "/")) j++; return P[j] ? P[j][0] : ""; };
  for (let i = 0; i < P.length; i++) {
    const [x, c] = P[i], arriba = pila[pila.length - 1];
    if (c == "/") { if (!arriba || arriba == "b") suelta(); else if (s) mas(" ", " "); continue; } if (c == "_") { if (s) mas(" ", " "); continue; }
    if (c == "c") { if (x[1] == "*") { suelta(); for (const l of x.replace(/^\/\*+\s*|\s*\*\/$/g, "").split("\n")) { mas("// " + l.replace(/^\s*\* ?/, ""), "c"); suelta(); } } else { mas(x, "c"); suelta(); } continue; }
    if (c == " " && x == "{") {
      const obj = /[(,=:\[?&|]$/.test(antes) || /^(return|const|let|import|export)$/.test(antes); mas(x, " "); antes = x; if (obj || sigue(i) == "}") { pila.push("o"); continue; } pila.push("b"); suelta(); hondo++; continue;
    }
    if (c == " " && x == "}") { if (pila.pop() == "b") { suelta(); hondo = Math.max(0, hondo - 1); mas(x, " "); antes = x; if (!/^(else|catch|finally|while|[),;.\]])/.test(sigue(i))) suelta(); continue; } mas(x, " "); antes = x; continue; }
    if (c == " " && (x == "(" || x == "[")) pila.push(x); else if (c == " " && (x == ")" || x == "]")) pila.pop();
    mas(x, c == "t" || c == "p" || c == "n" || c == "f" ? c : " "); antes = x; if (x == ";" && c == " " && (!pila.length || pila[pila.length - 1] == "b")) suelta();
  }
  suelta(); return L;
}

const DEFS = [/^ {0,2}(?:export )?(?:async )?function (\w+)\s*\(/, /^ {0,2}(?:export )?const (\w+) = (?:\([^)]*\)|\w+)(?:\s*:[^=]+)? =>/, /^  (?:private |public |static |async )*(\w+)\([^;]*\)\s*(?::[^{;=]+)?\{/];
/** las funciones de un archivo, en orden: [nombre, dónde empieza] */
export function funciones(t: string): { n: string; de: number }[] {
  const R: { n: string; de: number }[] = []; let de = 0; for (const l of t.split("\n")) { for (const d of DEFS) { const m = d.exec(l); if (m && !/^(if|for|while|switch|catch|return)$/.test(m[1])) { R.push({ n: m[1], de }); break; } } de += l.length + 1; } return R;
}
/** un SHADER escrito en el archivo (`const NOMBRE = … \`…\`;`): el comentario que lo explica y el programa de la placa, sin las comillas */
export function shader(t: string, n: string): string {
  const m = new RegExp("^(?:export )?const " + n + " = [^`]*`", "m").exec(t); if (!m) return ""; const a = m.index + m[0].length, b = t.indexOf("`;", a), L = t.slice(0, m.index).split("\n"); L.pop();
  let i = L.length; if (/\*\/\s*$/.test(L[i - 1] || "")) { while (i > 0 && !/^\s*\/\*/.test(L[i - 1])) i--; i--; } return L.slice(Math.max(0, i)).concat("").join("\n") + t.slice(a, b < 0 ? t.length : b);
}
/** el texto de una función, con el comentario que la explica arriba; "" = no está en ese archivo */
export function funcion(t: string, n: string): string {
  const f = funciones(t).filter((x) => x.n == n)[0]; if (!f) return ""; const flecha = DEFS[1].test(t.slice(f.de).split("\n")[0]); let h = 0, cuerpo = false, fin = f.de, antes = "";
  for (const [x, c] of piezas(t.slice(f.de))) { fin += x.length; if (c != " ") { if (c != "_" && c != "/" && c != "c") antes = x; continue; } if (flecha && x == ";" && !h) break; if (x == "{" && !h && !/^[:<|&]$/.test(antes)) cuerpo = true; if (/^[({\[]$/.test(x)) h++; else if (/^[)}\]]$/.test(x)) { h--; if (!h && x == "}" && cuerpo && !flecha) break; } antes = x; }
  const L = t.slice(0, f.de).split("\n"); L.pop(); let i = L.length; if (/\*\/\s*$/.test(L[i - 1] || "")) { while (i > 0 && !/^\s*\/\*/.test(L[i - 1])) i--; i--; } else while (i > 0 && /^\s*\/\//.test(L[i - 1])) i--;
  return L.slice(Math.max(0, i)).concat("").join("\n") + t.slice(f.de, fin);
}
