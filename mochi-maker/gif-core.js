/* 自研精简 GIF89a 编码器（纯函数，无外部依赖）
 * 仅含公开 GIF 格式封装：中位切分调色板 + LZW 可变码长压缩。
 * 可在 Node（测试）与浏览器 Worker 中复用。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.GifCore = factory();
})(typeof self !== "undefined" ? self : this, function () {

  /* ---------- 中位切分量化 ---------- */
  function medianCut(pixels, maxColors) {
    // pixels: [[r,g,b], ...]
    if (pixels.length === 0) return [[255, 255, 255]];
    let buckets = [pixels.slice()];
    while (buckets.length < maxColors) {
      // 找范围最大的桶
      let bi = -1, largest = -1, splitChan = 0;
      for (let i = 0; i < buckets.length; i++) {
        const b = buckets[i];
        if (b.length < 2) continue;
        let r0 = 255, r1 = 0, g0 = 255, g1 = 0, bl0 = 255, bl1 = 0;
        for (const p of b) {
          if (p[0] < r0) r0 = p[0]; if (p[0] > r1) r1 = p[0];
          if (p[1] < g0) g0 = p[1]; if (p[1] > g1) g1 = p[1];
          if (p[2] < bl0) bl0 = p[2]; if (p[2] > bl1) bl1 = p[2];
        }
        const rr = r1 - r0, gg = g1 - g0, bb = bl1 - bl0;
        const m = Math.max(rr, gg, bb);
        if (m > largest) { largest = m; bi = i; splitChan = m === rr ? 0 : m === gg ? 1 : 2; }
      }
      if (bi < 0 || largest === 0) break;
      const b = buckets[bi];
      b.sort((a, c) => a[splitChan] - c[splitChan]);
      const mid = b.length >> 1;
      buckets[bi] = b.slice(0, mid);
      buckets.push(b.slice(mid));
    }
    return buckets.map((b) => {
      let r = 0, g = 0, bl = 0;
      for (const p of b) { r += p[0]; g += p[1]; bl += p[2]; }
      const n = b.length || 1;
      return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)];
    });
  }

  /* 从全部帧抽样像素做全局调色板 */
  function buildPalette(frames, w, h, maxColors) {
    const sample = [];
    const per = Math.max(1, Math.floor((maxColors * 40) / frames.length));
    for (const buf of frames) {
      const data = new Uint8ClampedArray(buf);
      const step = Math.max(1, Math.floor(data.length / 4 / per));
      for (let i = 0; i < data.length; i += 4 * step) {
        sample.push([data[i], data[i + 1], data[i + 2]]);
      }
    }
    return medianCut(sample, maxColors);
  }

  /* 像素 -> 调色板索引，带 4-3-3 哈希缓存 */
  function mapPixels(data, palette) {
    const n = data.length / 4;
    const idx = new Uint8Array(n);
    const cache = new Map();
    for (let i = 0; i < n; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      const key = (r >> 4) * 512 + (g >> 5) * 32 + (b >> 5);
      let ci = cache.get(key);
      if (ci === undefined) {
        let best = 0, bestD = Infinity;
        for (let k = 0; k < palette.length; k++) {
          const p = palette[k];
          const dr = p[0] - r, dg = p[1] - g, db = p[2] - b;
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) { bestD = d; best = k; }
        }
        ci = best; cache.set(key, ci);
      }
      idx[i] = ci;
    }
    return idx;
  }

  /* ---------- LZW（GIF 可变码长） ---------- */
  function lzwEncode(indices, minCodeSize) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let dict = new Map();
    let next = eoiCode + 1;

    const out = [];
    let bitBuf = 0, bitLen = 0;
    const pushCode = (code) => {
      bitBuf |= code << bitLen;
      bitLen += codeSize;
      while (bitLen >= 8) { out.push(bitBuf & 255); bitBuf >>= 8; bitLen -= 8; }
    };
    const resetDict = () => { dict = new Map(); next = eoiCode + 1; codeSize = minCodeSize + 1; };

    pushCode(clearCode);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const combo = (prefix << 8) | k;
      if (dict.has(combo)) {
        prefix = dict.get(combo);
      } else {
        pushCode(prefix);
        if (next < 4096) {
          dict.set(combo, next++);
          if (next > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          pushCode(clearCode); resetDict();
        }
        prefix = k;
      }
    }
    pushCode(prefix);
    pushCode(eoiCode);
    if (bitLen > 0) out.push(bitBuf & 255);

    // 分块（每块 ≤255 字节）
    const blocks = [];
    for (let i = 0; i < out.length; i += 255) {
      const slice = out.slice(i, i + 255);
      blocks.push(slice.length, ...slice);
    }
    blocks.push(0); // 块结束
    return Uint8Array.from(blocks);
  }

  /* ---------- GIF 封装 ---------- */
  function buildGif(frames, w, h, delayMs, palette) {
    const bytes = [];
    const push = (...b) => bytes.push(...b);
    const writeStr = (s) => { for (const c of s) bytes.push(c.charCodeAt(0)); };
    const write16 = (v) => bytes.push(v & 255, (v >> 8) & 255);

    const colorCount = palette.length;
    let paletteBits = 1;
    while ((1 << paletteBits) < colorCount) paletteBits++;
    const paletteSize = 1 << paletteBits;

    writeStr("GIF89a");
    write16(w); write16(h);
    // packed: 全局色板标志1 + 色位深(paletteBits-1) + 排序0 + 色板大小(paletteBits-1)
    push(0x80 | (paletteBits - 1) << 4 | (paletteBits - 1));
    push(0); // 背景色索引
    push(0); // 宽高比

    // 全局色板（补齐到 paletteSize）
    for (let i = 0; i < paletteSize; i++) {
      const p = palette[i] || [0, 0, 0];
      push(p[0], p[1], p[2]);
    }

    // NETSCAPE 循环扩展
    push(0x21, 0xff, 11);
    writeStr("NETSCAPE2.0");
    push(3, 1, 0, 0, 0);

    const delay = Math.max(0, Math.round(delayMs / 10));
    for (const frame of frames) {
      const data = new Uint8ClampedArray(frame);
      const indices = mapPixels(data, palette);
      const lzw = lzwEncode(indices, 8);

      // 图形控制扩展
      push(0x21, 0xf9, 4);
      push(0); //  disposal=0, 无透明
      write16(delay);
      push(0, 0); // 透明索引 0，无透明

      // 图像描述符
      push(0x2c);
      write16(0); write16(0); // left, top
      write16(w); write16(h);
      push(0); // 无色板
      push(8); // LZW min code size
      bytes.push(...lzw);
    }
    push(0x3b); // trailer
    return Uint8Array.from(bytes);
  }

  function encode(frames, w, h, delayMs) {
    const palette = buildPalette(frames, w, h, 256);
    return buildGif(frames, w, h, delayMs, palette);
  }

  return { encode, buildPalette, mapPixels, lzwEncode, medianCut };
});
