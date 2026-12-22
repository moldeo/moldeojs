/**
 * ÁRBOL DE UN PROYECTO .mol (FCA 20-dic-2026; forest-keeper 22-dic, paso 3a) — función PURA, sin imports: recibe los objetos del proyecto
 * ya leídos (de la consola viva o del XML, en el test) y devuelve el árbol como datos. Dibujarlo es de otro (efecto `arbol_mol`, 3b).
 * Es una VISTA: el .mol y los .cfg siguen siendo la fuente.
 *
 * El HORIZONTE parte el árbol en tres zonas:
 *   arriba    = los objetos (efectos de todo tipo) y sus parámetros
 *   horizonte = los dispositivos de entrada/salida: lo que conecta afuera con los objetos
 *   abajo     = las raíces: recursos y archivos
 *
 * Un parámetro tiene uno o más ESTADOS (los <VAL> del .cfg) y sólo uno está activo; cada estado tiene una o más componentes (un color, 4).
 * Todo se calcula sobre el estado ACTIVO (`activo`, 0 al abrir): al cambiar de estado se vuelve a llamar. `estados` dice cuántos hay.
 * Por qué se mueve: `tiempo` (su fórmula usa el reloj), `puntero` (usa el mouse/toque). `anulado` = los nombra pero multiplicados por un
 * cero literal (`0.0000*sin(…)`, `(mousex-0.5)*0.0`), así que en pantalla no se mueve.
 * Los ENLACES salen de las fórmulas: `escena.respira*…` en un parámetro de `cielo` ⇒ cielo depende de escena.
 * No sigue cadenas: un parámetro que sólo copia a otro animado (`a.x`) sale con su enlace y sin `tiempo`.
 */

export interface moArbolParam { nombre: string; tipo: string; estados: string[][]; activo?: number; }
export interface moArbolObjeto { nombre: string; clase: string; tipo: string; params: moArbolParam[]; }

export type moArbolZona = "arriba" | "horizonte" | "abajo";
export interface moArbolNodo {
  id: string; padre: string; nombre: string; clase: "proyecto" | "objeto" | "param" | "archivo"; tipo: string; zona: moArbolZona;
  tiempo?: boolean; puntero?: boolean; anulado?: boolean; formula?: string; estados?: number;
}
/** `de` usa a `a`. param→param (fórmula) u objeto→archivo; `param` = el parámetro donde está escrito */
export interface moArbolEnlace { de: string; a: string; clase: "formula" | "archivo"; param: string; }
export interface moArbolMol { nodos: moArbolNodo[]; enlaces: moArbolEnlace[]; }

/** inlets que mo-effect.ts le pone a TODO efecto (Init): reloj y puntero. No valen como `objeto.t` ni `t(` */
const RELOJ = /(^|[^.\w])(timems|times|time|tempo|t|milliseconds|seconds|s)\b(?!\s*[.(])/;
const PUNTERO = /(^|[^.\w])mouse(x|y|z|button)\w*\b/;
const CERO = /^[-+]?0*\.?0+$/;
/** tipos cuyo valor es texto, no fórmula */
const TEXTO = ["TEXT", "TXT", "SCRIPT", "TEXTURE", "INLET", "OUTLET", "FONT", "OBJECT", "3DMODEL", "SOUND", "TEXTUREFOLDER", "MOLDEOOBJECT"];
const ARCHIVO = /^[^\s*()]+\.(png|jpe?g|gif|webp|svg|json|glsl|frag|vert|obj|gltf|glb|wav|mp3|ogg|mp4|webm|ttf|woff2?|txt)$/i;
const REF = /\b([A-Za-z_]\w*)\.([A-Za-z_]\w*)\b/g;

export function moArbolZonaDe(tipo: string): moArbolZona {
  return tipo == "iodevice" ? "horizonte" : tipo == "resource" ? "abajo" : "arriba";
}

/** parte por los operadores `ops` que están fuera de todo paréntesis */
function partir(f: string, ops: string): string[] {
  const r: string[] = [""];
  let prof = 0;
  for (const c of f) {
    if (c == "(") prof++; else if (c == ")") prof--;
    if (prof == 0 && ops.indexOf(c) >= 0) r.push(""); else r[r.length - 1] += c;
  }
  return r.map((x) => x.trim());
}

/** la fórmula sin los términos multiplicados por un cero literal: `0*sin(s)+a` ⇒ ["a"]; [] = no queda nada */
export function moArbolTerminosVivos(f: string): string[] {
  return partir(f, "+-").filter((x) => x != "" && !partir(x, "*").some((k) => CERO.test(k)));
}

export function moArbolDeProyecto(nombre: string, objetos: moArbolObjeto[]): moArbolMol {
  const nodos: moArbolNodo[] = [{ id: "/", padre: null, nombre, clase: "proyecto", tipo: "console", zona: "horizonte" }];
  const enlaces: moArbolEnlace[] = [];
  const existe: { [k: string]: boolean } = {};
  for (const o of objetos) for (const p of o.params) existe[o.nombre + "." + p.nombre] = true;
  const archivos: { [k: string]: boolean } = {};

  for (const o of objetos) {
    const zona = moArbolZonaDe(o.tipo);
    nodos.push({ id: o.nombre, padre: "/", nombre: o.nombre, clase: "objeto", tipo: o.tipo, zona });
    for (const p of o.params) {
      const id = o.nombre + "." + p.nombre;
      const n: moArbolNodo = { id, padre: o.nombre, nombre: p.nombre, clase: "param", tipo: p.tipo, zona };
      const vistos: { [k: string]: boolean } = {};
      if (p.estados.length > 1) n.estados = p.estados.length;
      let nombran = false;
      for (const v of p.estados[p.activo || 0] || []) {
        if (ARCHIVO.test(v)) {
          if (!archivos[v]) {
            archivos[v] = true;
            nodos.push({ id: "archivo:" + v, padre: "/", nombre: v, clase: "archivo", tipo: v.split(".").pop().toLowerCase(), zona: "abajo" });
          }
          if (!vistos[v]) { vistos[v] = true; enlaces.push({ de: o.nombre, a: "archivo:" + v, clase: "archivo", param: id }); }
          continue;
        }
        if (TEXTO.indexOf(p.tipo) >= 0) continue;
        if (RELOJ.test(v) || PUNTERO.test(v)) {
          nombran = true;
          for (const x of moArbolTerminosVivos(v)) { if (RELOJ.test(x)) n.tiempo = true; if (PUNTERO.test(x)) n.puntero = true; }
          if (!n.formula) n.formula = v;
        }
        // sólo es referencia si ese objeto y ese parámetro existen (`luces.json`, `Math.sin` no lo son)
        v.replace(REF, (ref) => {
          if (existe[ref] && ref != id && !vistos[ref]) { vistos[ref] = true; enlaces.push({ de: id, a: ref, clase: "formula", param: id }); }
          return ref;
        });
      }
      if (nombran && !n.tiempo && !n.puntero) n.anulado = true;
      nodos.push(n);
    }
  }
  return { nodos, enlaces };
}
