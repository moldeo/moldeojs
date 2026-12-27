#!/usr/bin/env node
/**
 * Test de src/app/mo-precarga.ts (las .cfg de un proyecto se piden de a cuatro).   node tools/test-mo-precarga.js
 * Sin navegador: http y DOMParser de mentira; el .mol es el REAL de L07_Paisaje.
 */
const fs = require("fs"), path = require("path"), assert = require("assert");
const ts = require(path.join(__dirname, "..", "node_modules", "typescript"));
const src = fs.readFileSync(path.join(__dirname, "..", "src", "app", "mo-precarga.ts"), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
const MOL = fs.readFileSync(path.join(__dirname, "..", "src", "assets", "molrepos", "inphini", "L07_Paisaje", "L07_Paisaje.mol"), "utf8");
// DOMParser mínimo: alcanza para <PARAM type><VAL><D>
const nodo = (attrs, inner) => ({
  getAttribute: (a) => (new RegExp(a + '="([^"]*)"').exec(attrs) || [])[1], textContent: inner.replace(/<[^>]*>/g, ""),
  getElementsByTagName: (t) => { const o = [], re = new RegExp(`<${t}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${t}>)`, "g"); let m; while ((m = re.exec(inner))) { o.push(nodo(m[1], m[2] || "")); } return o; },
});
global.DOMParser = class { parseFromString(s) { return nodo("", s); } };
function nuevo(search = "?precarga=1") {
  global.window = { location: { search } };
  const mod = { exports: {} };
  new Function("module", "exports", "require", js)(mod, mod.exports, () => ({ moCacheBust: (u) => u }));
  const h = { vivos: 0, max: 0, pedidas: [], disco: {}, fallar: {} };
  h.http = { get: (u) => ({ subscribe: (ok, mal) => {
    const url = u.split("?")[0]; h.pedidas.push(url); h.max = Math.max(h.max, ++h.vivos);
    setTimeout(() => { h.vivos--; if (h.fallar[url]) { h.fallar[url]--; mal({ status: 429 }); } else { ok(url.endsWith(".mol") ? MOL : (h.disco[url] || "v1")); } }, 5);
  } }) };
  h.leer = (url) => new Promise((ok, mal) => mod.exports.moPedirTexto(h.http, url, ok, mal));
  h.M = mod.exports; return h;
}
const casos = [];
const t = (nombre, f) => casos.push([nombre, f]);
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

t("lee del .mol los nombres, sin repetir", async () => {
  const c = nuevo().M.moConfigsDelMol(MOL);
  assert.ok(c.includes("cielo") && c.includes("arbol_grande") && c.includes("erase"));
  assert.strictEqual(new Set(c).size, c.length);
});
t("nunca más de cuatro a la vez y cada .cfg una sola vez", async () => {
  const h = nuevo(); await h.leer("/m/a.mol");
  for (const c of h.M.moConfigsDelMol(MOL)) { assert.strictEqual(await h.leer("/m/" + c + ".cfg"), "v1"); }
  assert.strictEqual(h.max, 4);
  const cfg = h.pedidas.filter((u) => u.endsWith(".cfg")); assert.strictEqual(new Set(cfg).size, cfg.length);
});
t("sin precarga=1 en la URL todo sigue como siempre: de a una", async () => {
  const h = nuevo("?role=player"); await h.leer("/m/a.mol"); await pausa(30);
  assert.deepStrictEqual(h.pedidas, ["/m/a.mol"]); await h.leer("/m/cielo.cfg"); assert.strictEqual(h.pedidas.length, 2); assert.strictEqual(h.max, 1);
});
t("la segunda lectura va al server: se ve lo recién guardado", async () => {
  const h = nuevo(); await h.leer("/m/a.mol"); await h.leer("/m/cielo.cfg");
  h.disco["/m/cielo.cfg"] = "v2"; assert.strictEqual(await h.leer("/m/cielo.cfg"), "v2");
});
t("volver a abrir el .mol descarta lo adelantado", async () => {
  const h = nuevo(); await h.leer("/m/a.mol"); await pausa(80);
  h.disco["/m/cielo.cfg"] = "v2"; await h.leer("/m/a.mol"); assert.strictEqual(await h.leer("/m/cielo.cfg"), "v2");
});
t("lo adelantado vence al minuto", async () => {
  const h = nuevo(), real = Date.now; await h.leer("/m/a.mol"); await pausa(80); h.disco["/m/cielo.cfg"] = "v2";
  Date.now = () => real() + 61000; try { assert.strictEqual(await h.leer("/m/cielo.cfg"), "v2"); } finally { Date.now = real; }
});
t("se entregan en el orden en que se piden, aunque bajen en otro o una falle", async () => {
  const h = nuevo(), orden = []; h.fallar["/m/valle.cfg"] = 1; await h.leer("/m/a.mol");
  const c = ["arbol_grande", "valle", "cielo", "erase"]; // el primero está al final de la cola
  await Promise.all(c.map((x) => h.leer("/m/" + x + ".cfg").then(() => orden.push(x))));
  assert.deepStrictEqual(orden, c); assert.ok(h.max <= 5, "a la vez " + h.max); // cuatro + el reintento de la que falló
});
t("si el adelanto falla, se pide de nuevo; si también falla, avisa", async () => {
  const h = nuevo(); h.fallar["/m/valle.cfg"] = 1; h.fallar["/m/cielo.cfg"] = 2; await h.leer("/m/a.mol");
  assert.strictEqual(await h.leer("/m/valle.cfg"), "v1");
  await assert.rejects(h.leer("/m/cielo.cfg"), (e) => e.status === 429);
});
t("un .mol roto no frena la carga", async () => {
  const h = nuevo(), D = global.DOMParser, w = console.warn; global.DOMParser = class { parseFromString() { throw new Error("roto"); } }; console.warn = () => {};
  try { assert.strictEqual(await h.leer("/m/a.mol"), MOL); } finally { global.DOMParser = D; console.warn = w; }
});
(async () => { for (const [n, f] of casos) { await f(); console.log("ok", n); } console.log(casos.length + " pruebas"); })().catch((e) => { console.error("FALLA", e); process.exit(1); });
