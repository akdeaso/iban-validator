// Fastest Bulk IBAN Checksum Validator (Node, standard library only).
// One pass over the input bytes. Body characters are consumed four at a
// time (or space + four, the grouped layout) through a 2-byte table:
// each entry packs the pair's multiplier and value modulo 97, using
// 100 = 3 (mod 97) for a letter, so the running remainder stays small
// and is reduced only rarely. A line whose answer is already decided
// (bad pattern, bad character, length over 34) is skipped by a tight
// scan to its newline. Answers are written as 12-byte lines (trailing
// spaces are not judged) with three 32-bit stores per line.
const fs = require('fs');
const inName = process.argv[2] ? null : fs.readdirSync('/input')[0];
const buf = fs.readFileSync(process.argv[2] || '/input/' + inName);
const n = buf.length;

// T[b]: -1 = not alphanumeric; else bit 12 = letter, bits 7-11 =
// multiplier mod 97 (digit 10, letter 100 = 3), bits 0-6 = value
// (digit 0-9, letter 10-35, either case).
const T = new Int16Array(256).fill(-1);
for (let d = 0; d < 10; d++) T[48 + d] = (10 << 7) | d;
for (let l = 0; l < 26; l++) {
  const c = (1 << 12) | (3 << 7) | (10 + l);
  T[65 + l] = c;
  T[97 + l] = c;
}
// T2[b0 | b1<<8]: 0 unless both bytes are alphanumeric; else
// (pair multiplier mod 97) << 7 | (pair value mod 97). Pair
// multipliers are 100 = 3, 1000 = 30 or 10000 = 9 (mod 97).
const T2 = new Uint16Array(65536);
{
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const bs = new Int32Array(62), vs = new Int32Array(62), ms = new Int32Array(62);
  for (let k = 0; k < 62; k++) {
    bs[k] = chars.charCodeAt(k);
    if (k < 10) { vs[k] = k; ms[k] = 10; }
    else { vs[k] = 10 + ((k - 10) % 26); ms[k] = 3; }
  }
  for (let a = 0; a < 62; a++) {
    const ba = bs[a], va = vs[a], ma = ms[a];
    for (let b = 0; b < 62; b++) {
      const realM2 = ms[b] === 10 ? 10 : 100;
      T2[ba | (bs[b] << 8)] = (((ma * ms[b]) % 97) << 7) | ((va * realM2 + vs[b]) % 97);
    }
  }
}

let cap = Math.max(1024, n >> 1) & ~3;
let out = Buffer.allocUnsafe(cap);
let out32 = new Uint32Array(out.buffer, out.byteOffset, cap >> 2);
let w = 0, i = 0;
while (i < n) {
  let pos = 0, cc0 = 88, cc1 = 88, f0 = 88, head = 0, mod = 0, bad = 0;
  // Head: first four non-space characters must be letter letter digit digit.
  const c0 = T[buf[i]], c1 = T[buf[i + 1]], c2 = T[buf[i + 2]], c3 = T[buf[i + 3]];
  if (c0 >= 4096 && c1 >= 4096 && c2 >= 0 && c2 < 4096 && c3 >= 0 && c3 < 4096) {
    cc0 = buf[i] & 223;
    cc1 = buf[i + 1] & 223;
    head = ((c0 & 127) * 100 + (c1 & 127)) * 100 + (c2 & 127) * 10 + (c3 & 127);
    pos = 4;
    i += 4;
  } else {
    while (i < n) {
      const b = buf[i++];
      if (b === 32) continue;
      if (b === 10) { bad = 1; i--; break; }
      const c = T[b];
      if (c < 0) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
      if (pos < 2) {
        if (c < 4096) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
        if (pos === 0) f0 = b & 223; else { cc0 = f0; cc1 = b & 223; }
        head = head * 100 + (c & 127);
        pos++;
      } else {
        if (c >= 4096) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
        head = head * 10 + (c & 127);
        if (++pos === 4) break;
      }
    }
  }
  if (!bad && pos === 4) {
    // Body: everything after the head, rearranged-number order.
    while (i < n) {
      const e1 = T2[buf[i] | (buf[i + 1] << 8)];
      if (e1) {
        const e2 = T2[buf[i + 2] | (buf[i + 3] << 8)];
        mod = mod * (e1 >> 7) + (e1 & 127);
        if (e2) {
          mod = mod * (e2 >> 7) + (e2 & 127);
          pos += 4; i += 4;
        } else {
          pos += 2; i += 2;
        }
        if (mod > 1e12) mod %= 97;
        if (pos > 34) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
        continue;
      }
      if (buf[i] === 32) {
        const f1 = T2[buf[i + 1] | (buf[i + 2] << 8)];
        if (f1) {
          const f2 = T2[buf[i + 3] | (buf[i + 4] << 8)];
          if (f2) {
            mod = mod * (f1 >> 7) + (f1 & 127);
            mod = mod * (f2 >> 7) + (f2 & 127);
            if (mod > 1e12) mod %= 97;
            pos += 4; i += 5;
            if (pos > 34) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
            continue;
          }
        }
        i++;
        continue;
      }
      const b = buf[i++];
      if (b === 10) { i--; break; }
      const c = T[b];
      if (c < 0) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
      mod = mod * ((c >> 7) & 31) + (c & 127);
      if (mod > 1e12) mod %= 97;
      if (++pos > 34) { bad = 1; while (i < n && buf[i] !== 10) i++; break; }
    }
  }
  if (i < n && buf[i] === 10) i++;
  if (w + 3 > (cap >> 2)) {
    const no = Buffer.allocUnsafe(cap * 2);
    no.set(out);
    out = no;
    cap *= 2;
    out32 = new Uint32Array(out.buffer, out.byteOffset, cap >> 2);
  }
  const valid = !bad && pos >= 15 && pos <= 34 &&
    ((mod % 97) * 1000000 + head) % 97 === 1;
  out32[w] = cc0 | (cc1 << 8) | (32 << 16) | ((valid ? 86 : 73) << 24);
  out32[w + 1] = valid ? 0x44494c41 : 0x4c41564e;
  out32[w + 2] = valid ? 0x0a202020 : 0x0a204449;
  w += 3;
}
fs.writeFileSync(process.argv[3] || '/output/' + inName.slice(0, -3) + '.out',
  out.subarray(0, w * 4));
