/* GIF 导出封装：后台 Worker 编码，主线程不卡顿。
 * 编码器本体在 gif-core.js（同源 fetch 后注入 Worker）。
 */
"use strict";

let _workerUrl = null;

async function _getWorkerUrl() {
  if (_workerUrl) return _workerUrl;
  const coreSrc = await fetch("./gif-core.js").then((r) => {
    if (!r.ok) throw new Error("gif-core.js load failed");
    return r.text();
  });
  const workerSrc =
    coreSrc +
    "\nself.onmessage = (e) => {\n" +
    "  const { frames, w, h, delayMs } = e.data;\n" +
    "  const out = self.GifCore.encode(frames, w, h, delayMs);\n" +
    "  self.postMessage(out.buffer, [out.buffer]);\n" +
    "};";
  _workerUrl = URL.createObjectURL(new Blob([workerSrc], { type: "application/javascript" }));
  return _workerUrl;
}

function encodeGifFrames(frames, w, h, delayMs) {
  return new Promise(async (resolve, reject) => {
    let worker;
    try {
      const url = await _getWorkerUrl();
      worker = new Worker(url);
      worker.onmessage = (ev) => { worker.terminate(); resolve(ev.data); };
      worker.onerror = (err) => { worker.terminate(); reject(err); };
      const transfer = frames.map((f) => f);
      worker.postMessage({ frames, w, h, delayMs }, transfer);
    } catch (err) {
      if (worker) worker.terminate();
      reject(err);
    }
  });
}
