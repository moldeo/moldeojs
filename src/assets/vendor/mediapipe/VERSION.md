# @mediapipe/tasks-vision 1.5.0 — vendorizado (Espejo #1243, 20-dic-2026)

- Origen: https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-1.5.0.tgz
  sha1 `b55187c4b509cf19673a06ad37a41de68aab6bc5` · integrity `sha512-xO/MMBsBGxJAdFMWOh4B95tPC4sP1p7qIYL3M3Is69r/h7/Vc0dfYAj4+MQRXQDG8TwwPzflgldiH/2FGrX6EQ==`
- Licencia: Apache-2.0 (`LICENSE`); avisos de terceros y aviso de privacidad de Google en `NOTICE` (sin modificar).
- Copiado SÓLO lo que se carga: `vision_bundle.mjs` (sha256 841243fa…) y la variante `wasm/vision_wasm_internal.{js,wasm}`
  (sha256 67b4ad67… / 19a52123…), que es la que elige `FilesetResolver.forVisionTasks(base)` sin `useModule`.
  Fuera: `vision_wasm_module_internal.*` (variante módulo) y `mask_tracker_*` (otra tarea), ~50 MB.
- NOTICE dice: «MediaPipe Tasks APIs send metrics about the performance and utilization of the APIs … to Google».
  Ver el informe del recurso `mediapipe` en moldeojs sobre qué se midió en la red.
- Modelo (en el proyecto, no acá): `selfie_segmenter.tflite` float16, 249 537 B, md5 (base64) `Oy4+HPx9MVOMrwD/Tg+6jA==` =
  x-goog-hash de https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite
- Medido 20-dic (headless, 10 corridas de ~15–25 s con el recurso activo): **0 pedidos de red fuera del servidor local**
  (sólo el modelo, el wasm y dos `blob:`). No prueba que nunca mande métricas (sesiones largas, otro navegador): a re-medir
  antes de publicar algo que diga «la cámara no sale del dispositivo».
