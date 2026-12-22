#!/usr/bin/env node
/**
 * Test de src/app/mo-arbol-mol.ts sobre los .cfg REALES de L07_Paisaje + casos inventados.   node tools/test-mo-arbol-mol.js
 * Los totales esperados se cuentan acá con otro método (texto crudo de los .cfg), no copiando la salida de la función.
 */
const fs = require("fs"), path = require("path"), assert = require("assert");
const ts = require(path.join(__dirname, "..", "node_modules", "typescript"));
const src = fs.readFileSync(path.join(__dirname, "..", "src", "app", "mo-arbol-mol.ts"), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const A = mod.exports;
const dir = path.join(__dirname, "..", "src", "assets", "molrepos", "inphini", "L07_Paisaje");
const cfgs = fs.readdirSync(dir).filter((f) => f.endsWith(".cfg"));
const crudo = cfgs.map((f) => fs.readFileSync(path.join(dir, f), "latin1"));
const objetos = cfgs.map((f, i) => {
  const params = [];
  const re = /<PARAM\s+name="([^"]+)"\s+type="([^"]+)"[^>]*?(\/>|>([\s\S]*?)<\/PARAM>)/g;
  let m;
  while ((m = re.exec(crudo[i]))) {
    const estados = (m[4] || "").split("<VAL>").slice(1).map((v) => (v.match(/<D\b[^>]*>[\s\S]*?<\/D>/g) || []).map((d) => d.replace(/<[^>]*>/g, "").trim()));
    params.push({ nombre: m[1], tipo: m[2], estados });
  }
  const n = path.basename(f, ".cfg");
  return { nombre: n, clase: n, tipo: n == "erase" ? "preeffect" : "effect", params };
});
const R = A.moArbolDeProyecto("L07_Paisaje", objetos);
const de = (c) => R.nodos.filter((x) => x.clase == c);
const nodo = (id) => R.nodos.find((x) => x.id == id);
const t = (nombre, f) => { f(); console.log("ok", nombre); };

t("L07: objetos y parámetros = los del texto crudo", () => {
  assert.strictEqual(de("objeto").length, cfgs.length);
  assert.strictEqual(de("param").length, crudo.reduce((s, x) => s + x.split("<PARAM ").length - 1, 0));
});
t("L07: en CADA estado, todo param que nombra el reloj sale animado o anulado, y ninguno más", () => {
  const max = Math.max(...objetos.map((o) => Math.max(...o.params.map((p) => p.estados.length))));
  for (let k = 0; k < max; k++) {
    const r = A.moArbolDeProyecto("L07", objetos.map((o) => ({ ...o, params: o.params.map((p) => ({ ...p, activo: Math.min(k, Math.max(0, p.estados.length - 1)) })) })));
    const ps = r.nodos.filter((x) => x.clase == "param");
    const esperados = crudo.reduce((s, x) => s + x.split("<PARAM ").slice(1).filter((b) => {
      const v = b.split("</PARAM>")[0].split("<VAL>").slice(1); return v.length && v[Math.min(k, v.length - 1)].includes("seconds");
    }).length, 0);
    const vivos = ps.filter((p) => p.tiempo), nulos = ps.filter((p) => p.anulado && p.formula.includes("seconds"));
    assert.strictEqual(vivos.length + nulos.length, esperados);
    console.log("   estado", k, "· con reloj", vivos.length, "· con puntero", ps.filter((p) => p.puntero).length, "· anulados", ps.filter((p) => p.anulado).length,
      "· enlaces de fórmula", r.enlaces.filter((e) => e.clase == "formula").length, "· archivos", r.nodos.filter((x) => x.clase == "archivo").length);
  }
  assert.ok(nodo("escena.pos_cuad_x").anulado);
});
t("L07: los archivos existen en la carpeta y van abajo", () => {
  assert.ok(de("archivo").length > 0);
  for (const a of de("archivo")) { assert.ok(fs.existsSync(path.join(dir, a.nombre)), a.nombre); assert.strictEqual(a.zona, "abajo"); }
});
t("L07: cielo depende de escena por la fórmula", () => {
  assert.ok(R.enlaces.some((e) => e.de == "cielo.pos_cuad_x" && e.a.startsWith("escena.")));
});
t("ids únicos; todo padre y todo extremo de enlace existe", () => {
  const ids = new Set(R.nodos.map((x) => x.id));
  assert.strictEqual(ids.size, R.nodos.length);
  for (const x of R.nodos) if (x.padre !== null) assert.ok(ids.has(x.padre), x.id);
  for (const e of R.enlaces) assert.ok(ids.has(e.de) && ids.has(e.a), e.de + " → " + e.a);
});
t("casos: zonas, luces.json no es fórmula, 0*a+b: queda vivo sólo b, puntero", () => {
  const r = A.moArbolDeProyecto("x", [
    { nombre: "cam", clase: "camera", tipo: "iodevice", params: [] },
    { nombre: "tex", clase: "textures", tipo: "resource", params: [] },
    { nombre: "luces", clase: "p", tipo: "effect", params: [
      { nombre: "json", tipo: "FUNCTION", estados: [["1"]] },
      { nombre: "puntos", tipo: "TEXT", estados: [["luces.json"]] },
      { nombre: "a", tipo: "FUNCTION", estados: [["0.0*sin(seconds)+mousex"]] },
      { nombre: "b", tipo: "FUNCTION", estados: [["0*sin(seconds+1)"]] },
      { nombre: "c", tipo: "FUNCTION", estados: [["0.5*sin(seconds)"]] }] }]);
  const g = (id) => r.nodos.find((x) => x.id == id);
  assert.strictEqual(g("cam").zona, "horizonte"); assert.strictEqual(g("tex").zona, "abajo"); assert.strictEqual(g("luces").zona, "arriba");
  assert.deepStrictEqual(r.enlaces.map((e) => e.clase), ["archivo"]);
  assert.ok(!g("luces.a").tiempo && g("luces.a").puntero && !g("luces.a").anulado);   // el término del reloj está muerto, el del puntero no
  assert.deepStrictEqual(A.moArbolTerminosVivos("-(mousex-0.5)*0.0000"), []);
  assert.deepStrictEqual(A.moArbolTerminosVivos("0.5*sin(s)"), ["0.5*sin(s)"]);
  const h = A.moArbolDeProyecto("y", [{ nombre: "o", clase: "i", tipo: "effect", params: [
    { nombre: "t", tipo: "FUNCTION", estados: [["2"], ["o.t+1"], ["sin(t)"]], activo: 1 },
    { nombre: "u", tipo: "FUNCTION", estados: [["2"], ["cos(time)"]], activo: 1 }] }]).nodos;
  assert.ok(!h[2].tiempo && h[2].estados == 3 && h[3].tiempo);              // `o.t` no es el reloj; manda el estado activo
  assert.ok(g("luces.b").anulado && !g("luces.b").tiempo);
  assert.ok(g("luces.c").tiempo && !g("luces.c").anulado);
});
