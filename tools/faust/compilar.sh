#!/usr/bin/env bash
# Compila los .dsp de esta carpeta a src/assets/data/effects/faust/moldeo/<nombre>.{wasm,json}.
# FAUSTWASM = carpeta de @grame/faustwasm (0.25.1). Es sólo la herramienta: no se publica con el reproductor.
set -euo pipefail
A=$(cd "$(dirname "$0")" && pwd); S=$A/../../src/assets/data/effects/faust/moldeo; : "${FAUSTWASM:?falta FAUSTWASM=<carpeta de @grame/faustwasm>}"; mkdir -p "$S"
for d in "$A"/*.dsp; do n=$(basename "$d" .dsp); t=$(mktemp -d); node "$FAUSTWASM/scripts/faust2wasm.js" "$d" "$t" -no-template >/dev/null
  cp "$t/dsp-module.wasm" "$S/$n.wasm"
  # sólo lo que usa el reproductor: ni rutas de esta máquina ni opciones
  python3 -I - "$t/dsp-meta.json" "$S/$n.json" <<'P'
import json, sys
m = json.load(open(sys.argv[1])); L = []
def baja(u):
    for x in u:
        if "items" in x: baja(x["items"])
        elif "index" in x and x["type"] in ("hslider", "vslider", "nentry", "button", "checkbox"): L.append({"n": x["label"], "i": x["index"], "de": x.get("init", 0), "a": x.get("min", 0), "b": x.get("max", 1)})
baja(m["ui"]); json.dump({"faust": m["version"], "size": m["size"], "entra": m["inputs"], "sale": m["outputs"], "p": L}, open(sys.argv[2], "w"), separators=(",", ":"))
P
  rm -r "$t"; done; ls -l "$S"
