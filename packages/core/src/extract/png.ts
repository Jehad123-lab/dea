// The one thing DEA needs from a PNG to look at a frame's pixels: an RGBA8 buffer. Screenshots DEA takes itself are 8-bit
// RGB or RGBA and not interlaced, so this reads those and refuses the rest by name instead of guessing — a wrong guess
// would score a frame against nothing. zlib is Node's own; no image library is involved.

import { deflateSync, inflateSync } from 'node:zlib';

export interface DecodedPng {
  width: number;
  height: number;
  /** row-major RGBA8, 4 bytes per pixel */
  rgba: Uint8Array;
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Decode an 8-bit RGB/RGBA, non-interlaced PNG into RGBA8. */
export function decodePng(buf: Uint8Array): DecodedPng {
  if (buf.length < 8 || SIGNATURE.some((b, i) => buf[i] !== b)) throw new Error('not a PNG (bad signature)');
  let width = 0;
  let height = 0;
  let depth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Uint8Array[] = [];
  let at = 8;
  while (at + 8 <= buf.length) {
    const len = readU32(buf, at);
    const type = String.fromCharCode(buf[at + 4] as number, buf[at + 5] as number, buf[at + 6] as number, buf[at + 7] as number);
    const body = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') {
      width = readU32(body, 0);
      height = readU32(body, 4);
      depth = body[8] as number;
      colorType = body[9] as number;
      interlace = body[12] as number;
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    at += 12 + len;
  }
  if (!width || !height) throw new Error('PNG has no IHDR');
  if (depth !== 8) throw new Error(`PNG is ${depth}-bit: only 8-bit is read`);
  if (interlace !== 0) throw new Error('PNG is interlaced: not read');
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!channels) throw new Error(`PNG colour type ${colorType} is not RGB/RGBA`);
  if (!idat.length) throw new Error('PNG has no image data');

  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) throw new Error('PNG image data is short');

  // undo the per-row filters (None, Sub, Up, Average, Paeth) into the previous row's bytes
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] as number;
    const from = y * (stride + 1) + 1;
    const to = y * stride;
    for (let x = 0; x < stride; x++) {
      const rawByte = raw[from + x] as number;
      const left = x >= channels ? (out[to + x - channels] as number) : 0;
      const up = y > 0 ? (out[to - stride + x] as number) : 0;
      const upLeft = y > 0 && x >= channels ? (out[to - stride + x - channels] as number) : 0;
      let v: number;
      switch (filter) {
        case 0:
          v = rawByte;
          break;
        case 1:
          v = rawByte + left;
          break;
        case 2:
          v = rawByte + up;
          break;
        case 3:
          v = rawByte + ((left + up) >> 1);
          break;
        case 4:
          v = rawByte + paeth(left, up, upLeft);
          break;
        default:
          throw new Error(`PNG row ${y} has filter ${filter}`);
      }
      out[to + x] = v & 0xff;
    }
  }
  if (channels === 4) return { width, height, rgba: out };
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < out.length; i += 3, j += 4) {
    rgba[j] = out[i] as number;
    rgba[j + 1] = out[i + 1] as number;
    rgba[j + 2] = out[i + 2] as number;
    rgba[j + 3] = 255;
  }
  return { width, height, rgba };
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function readU32(b: Uint8Array, at: number): number {
  return (((b[at] as number) << 24) | ((b[at + 1] as number) << 16) | ((b[at + 2] as number) << 8) | (b[at + 3] as number)) >>> 0;
}

/**
 * The reverse, for tests and for writing a frame DEA made itself: an RGBA8 image as a PNG, one filter (None) per row.
 * Not a general encoder — no palette, no interlacing, no compression tuning.
 */
export function encodePng(img: { width: number; height: number; rgba: Uint8Array }): Buffer {
  const stride = img.width * 4;
  const raw = Buffer.alloc((stride + 1) * img.height);
  for (let y = 0; y < img.height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(img.rgba.buffer, img.rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from(SIGNATURE), chunk('IHDR', ihdr), chunk('IDAT', deflate(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function chunk(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'latin1'), body])) >>> 0, 0);
  return Buffer.concat([head, body, crc]);
}

function deflate(buf: Buffer): Buffer {
  // zlib's own deflate, in a zlib wrapper: what a PNG IDAT holds
  return deflateSync(buf);
}

let crcTable: Uint32Array | null = null;
function crc32(buf: Buffer): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of buf) c = (crcTable[(c ^ b) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
