import { describe, expect, it } from 'vitest';
import { decodePng, encodePng } from '../src/extract/png.ts';
import { type Luma, ssim as ssimTs } from '../src/extract/score.ts';
import { motionKernel } from '../src/wasm/motion.ts';

/** a w×h RGBA8 frame from a function of x, y */
function frame(w: number, h: number, f: (x: number, y: number) => [number, number, number]): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = f(x, y);
      const i = (y * w + x) * 4;
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = 255;
    }
  return out;
}

const luma = (rgba: Uint8Array, w: number, h: number): Luma => {
  const l = new Float64Array(w * h);
  for (let i = 0; i < l.length; i++) l[i] = 0.2126 * (rgba[i * 4] as number) + 0.7152 * (rgba[i * 4 + 1] as number) + 0.0722 * (rgba[i * 4 + 2] as number);
  return { w, h, l, mask: new Uint8Array(w * h) };
};

describe('the WASM motion kernel', () => {
  const W = 320;
  const H = 200;
  const a = frame(W, H, (x, y) => [(x * 255) / W, (y * 255) / H, ((x + y) * 7) % 256]);

  it('is the committed binary, and it loads in Node', () => {
    const k = motionKernel();
    expect(k.source.bytes).toBeGreaterThan(500);
    expect(k.source.from).toBe('file');
  });

  it('says a frame is identical to itself', () => {
    const k = motionKernel();
    expect(k.ssim(W, H, a, a)).toBeCloseTo(1, 5);
    expect(k.changed(W, H, a, a)).toBe(0);
    expect(k.motion(W, H, a, a)).toBe(0);
    let sum = 0;
    for (let i = 0; i < W * H; i++) sum += 0.2126 * (a[i * 4] as number) + 0.7152 * (a[i * 4 + 1] as number) + 0.0722 * (a[i * 4 + 2] as number);
    expect(k.meanLuma(W, H, a)).toBeCloseTo(sum / (W * H), 2);
  });

  it('says an inverted frame is a different picture, and counts every pixel', () => {
    const k = motionKernel();
    const inv = frame(W, H, (x, y) => [255 - Math.round((x * 255) / W), 255 - Math.round((y * 255) / H), 255 - (((x + y) * 7) % 256)]);
    expect(k.ssim(W, H, a, inv)).toBeLessThan(0.5);
    expect(k.changed(W, H, a, inv)).toBe(W * H);
    expect(k.motion(W, H, a, inv)).toBeGreaterThan(20);
  });

  it('sees a one-pixel move as a small change, not as a new picture', () => {
    const k = motionKernel();
    const moved = frame(W, H, (x, y) => [((x + 1) * 255) / W, (y * 255) / H, ((x + y + 1) * 7) % 256]);
    const s = k.ssim(W, H, a, moved);
    expect(s).toBeGreaterThan(0.6);
    expect(s).toBeLessThan(0.999);
    expect(k.changed(W, H, a, moved)).toBeGreaterThan(0);
    expect(k.changed(W, H, a, moved)).toBeLessThan(W * H);
  });

  it('agrees with the TypeScript SSIM the scores already use', () => {
    const k = motionKernel();
    const b = frame(W, H, (x, y) => [255 - ((x * 3) % 256), (y * 2) % 256, (x * y) % 256]);
    const wasm = k.ssim(W, H, a, b, 8, 4);
    const ts = ssimTs(luma(a, W, H), luma(b, W, H), 8, 4);
    expect(Math.abs(wasm - ts)).toBeLessThan(0.02);
  });

  it('handles a frame smaller than a window without dividing by zero', () => {
    const k = motionKernel();
    const tiny = new Uint8Array(4 * 4);
    expect(k.ssim(2, 2, tiny, tiny, 8, 4)).toBe(0);
    expect(k.changed(0, 0, tiny, tiny)).toBe(0);
  });
});

describe('the PNG reader the playback check puts frames through', () => {
  it('round-trips an RGBA frame', () => {
    const w = 17;
    const h = 9;
    const rgba = frame(w, h, (x, y) => [(x * 15) % 256, (y * 25) % 256, (x * y) % 256]);
    const png = encodePng({ width: w, height: h, rgba });
    const back = decodePng(new Uint8Array(png));
    expect(back.width).toBe(w);
    expect(back.height).toBe(h);
    expect(Buffer.from(back.rgba).equals(Buffer.from(rgba))).toBe(true);
  });

  it('reads a PNG a browser wrote (RGB, no alpha)', () => {
    // the same frame as RGB, the way a screenshot of an opaque page comes back
    const w = 8;
    const h = 4;
    const rgba = frame(w, h, (x, y) => [x * 8, y * 20, 128]);
    const png = encodePng({ width: w, height: h, rgba });
    const rgb = decodePng(new Uint8Array(png));
    expect(rgb.rgba.length).toBe(w * h * 4);
    expect(rgb.rgba[3]).toBe(255);
  });

  it('refuses what it cannot read, by name', () => {
    expect(() => decodePng(new Uint8Array([1, 2, 3, 4]))).toThrow(/not a PNG/);
  });
});
