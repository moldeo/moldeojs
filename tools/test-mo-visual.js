#!/usr/bin/env node
/**
 * E9 — test de la lógica PURA del árbol visual (src/app/mo-visual.ts) sobre los visual.json REALES de L07_Paisaje / L07_Noche.
 *   node tools/test-mo-visual.js        (desde la raíz del repo; usa node_modules/typescript para transpilar)
 * Sin navegador: herencia, auto por hora y luna, stubs de otra escena, compilado a multiplicadores, interpolación, luna real.
 */
const fs = require("fs"), path = require("path"), assert = require("assert");
const ts = require(path.join(__dirname, "..", "node_modules", "typescript"));
const src = fs.readFileSync(path.join(__dirname, "..", "src", "app", "mo-visual.ts"), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", "require", js)(mod, mod.exports, (m) => (m === "./mo-cache-bust" ? { moCacheBust: (u) => u } : require(m)));
const V = mod.exports;
const base = path.join(__dirname, "..", "src", "assets", "molrepos", "inphini");
const dia = JSON.parse(fs.readFileSync(path.join(base, "L07_Paisaje", "visual.json"), "utf8"));
const noche = JSON.parse(fs.readFileSync(path.join(base, "L07_Noche", "visual.json"), "utf8"));
const ctx = (hora, luna, fase) => ({ hora, luna, fase: fase === undefined ? 0.5 : fase, fecha: "" });
let n = 0;
const t = (nombre, f) => { f(); n++; console.log("ok", nombre); };

t("herencia: la hoja pisa sólo lo suyo y hereda el resto", () => {
  const r = V.moVisResolver(dia, "dia/nublado");
  assert.deepStrictEqual(r._cadena, ["visual", "dia", "dia/nublado"]);
  assert.strictEqual(r.luz.intensidad, 0.2);                 // pisado
  assert.strictEqual(r.luz.capa, "sol");                     // heredado de la raíz
  assert.strictEqual(r.luz.sombra.capa, "sombra");           // heredado (merge profundo)
  assert.strictEqual(r.cuando, undefined);                   // cuando no se hereda
});
t("ruta con prefijo visual/ y barras sobrantes", () => {
  assert.strictEqual(V.moVisResolver(noche, "/visual/noche/luna_llena/")._ruta, "noche/luna_llena");
});
t("ruta que vive en OTRA escena ⇒ el stub con escena", () => {
  const r = V.moVisResolver(dia, "noche/luna_llena");
  assert.strictEqual(r._ruta, "noche");
  assert.strictEqual(r.escena, "/e/forest-hero-noche/mol/L07_Noche.mol");
  assert.strictEqual(V.moVisResolver(noche, "dia/eclipse").escena, "/e/forest-hero/mol/L07_Paisaje.mol");
});
t("auto: 13 h ⇒ dia/soleado; 23 h ⇒ noche (otra escena); 3 h cruza medianoche", () => {
  assert.strictEqual(V.moVisAuto(dia, ctx(13, 0.9), false), "dia/soleado");
  assert.strictEqual(V.moVisAuto(dia, ctx(23, 0.9), false), "noche");
  assert.strictEqual(V.moVisAuto(dia, ctx(3, 0.9), false), "noche");
  assert.strictEqual(V.moVisAuto(dia, ctx(19.49, 0.9), false), "dia/soleado");
  assert.strictEqual(V.moVisAuto(dia, ctx(19.5, 0.9), false), "noche");
});
t("auto en la escena noche: la luna real elige la hoja", () => {
  assert.strictEqual(V.moVisAuto(noche, ctx(23, 0.92), false), "noche/luna_llena");
  assert.strictEqual(V.moVisAuto(noche, ctx(23, 0.10), false), "noche/luna_nueva");
  assert.strictEqual(V.moVisAuto(noche, ctx(13, 0.92), false), "dia");          // de día ⇒ stub del día
});
t("auto_tema: se queda en la escena cargada (no salta), elige la hoja", () => {
  assert.strictEqual(V.moVisAuto(noche, ctx(13, 0.92), true), "noche/luna_llena");
  assert.strictEqual(V.moVisAuto(noche, ctx(13, 0.05), true), "noche/luna_nueva");
  assert.strictEqual(V.moVisAuto(dia, ctx(23, 0.5), true), "dia/soleado");
});
const capasNoche = ["escena", "cielo", "sol", "sombra", "nube1", "velo", "luces", "hoja1"];
t("compilar: luna nueva apaga la luna y su sombra, tiñe todo salvo velo/sombra", () => {
  const c = V.moVisCompilar(V.moVisResolver(noche, "noche/luna_nueva"), capasNoche);
  assert.strictEqual(c.sol.a, 0);
  assert.strictEqual(c.sombra.a, 0);
  assert.strictEqual(c.nube1.r, 0.76);
  assert.strictEqual(c.cielo.b, 0.9);
  assert.strictEqual(c.velo.fijo, 1); assert.strictEqual(c.velo.a, 0.12); assert.strictEqual(c.velo.r, 0.02);
});
t("compilar: luna llena = luna entera, sombra fuera (alfa 0)", () => {
  const c = V.moVisCompilar(V.moVisResolver(noche, "noche/luna_llena"), capasNoche);
  assert.strictEqual(c.sol.a, 1);
  assert.strictEqual(c.sombra.a, 0);
  assert.strictEqual(c.velo.a, 0);
});
t("compilar: eclipse = sombra centrada sobre el sol, del color oscuro", () => {
  const c = V.moVisCompilar(V.moVisResolver(dia, "dia/eclipse"), ["cielo", "sol", "sombra", "velo", "luces"]);
  assert.strictEqual(c.sombra.a, 1); assert.strictEqual(c.sombra.dx, 0); assert.strictEqual(c.sombra.fijo, 1);
  assert.strictEqual(c.sombra.r, 0.05);
  assert.strictEqual(c.cielo.r, 0.42);
});
t("fase intermedia (nodo nuevo = UN bloque): la sombra se corre, hemisferio sur creciente ⇒ a la derecha", () => {
  const arbol = JSON.parse(JSON.stringify(noche));
  arbol.nodos["noche/luna_creciente"] = { hereda_de: "noche/luna_llena", luz: { fase: 0.25 } };   // ← el bloque
  const r = V.moVisResolver(arbol, "noche/luna_creciente");
  assert.deepStrictEqual(r._cadena, ["visual", "noche", "noche/luna_llena", "noche/luna_creciente"]);
  const c = V.moVisCompilar(r, capasNoche);
  assert.strictEqual(c.sol.a, 1);
  assert.strictEqual(c.sombra.a, 1);
  assert.ok(Math.abs(c.sombra.dx - 2.1 * 0.0121 * 0.5) < 1e-9, c.sombra.dx);
  assert.ok(V.moVisHijos(arbol.nodos, "noche").indexOf("noche/luna_creciente") >= 0);   // cuelga de noche (ruta), hereda de llena
});
t("interpolar: mitad de camino entre nueva y llena", () => {
  const A = V.moVisCompilar(V.moVisResolver(noche, "noche/luna_nueva"), capasNoche);
  const B = V.moVisCompilar(V.moVisResolver(noche, "noche/luna_llena"), capasNoche);
  const M = V.moVisMezclar(A, B, 0.5);
  assert.strictEqual(M.sol.a, 0.5);
  assert.ok(Math.abs(M.nube1.r - 0.88) < 1e-9);
});
t("luna real: 13-dic-2026 y la luna llena del 24-dic-2026", () => {
  const a = V.moVisLuna(new Date("2026-12-09T00:00:00Z"));   // luna nueva ≈ 9-dic-2026
  const b = V.moVisLuna(new Date("2026-12-24T01:28:00Z"));   // luna llena 24-dic-2026 01:28 UTC
  assert.ok(a.luna < 0.05, "nueva " + a.luna);
  assert.ok(b.luna > 0.98, "llena " + b.luna);
});
t("contexto con ahora= simulado (hora LOCAL)", () => {
  const c = V.moVisContextoDe("2026-12-13T22:30:00");
  assert.strictEqual(c.hora, 22.5);
});
t("guion: varios nodos con sus tiempos; uno solo = como antes", () => {
  assert.deepStrictEqual(V.moVisGuion("amanecer/alba", "9"), [{ ruta: "amanecer/alba", seg: 9 }]);
  assert.deepStrictEqual(V.moVisGuion("a, b,c", "3,6").map((g) => g.seg), [3, 6, 6]);
  assert.strictEqual(V.moVisGuion("a", null)[0].seg, 8);
  assert.deepStrictEqual(V.moVisGuion(null, "3"), []);
});
console.log(n, "tests OK");
