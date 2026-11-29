import { describe, expect, it } from 'vitest';
import { isScenePass } from '../src/replay/graph.ts';
import { packProxies } from '../src/replay/rebuild.ts';

const step = (pos: number[], idx: number[], uv: number[]) => ({ op: 'draw', proxy: { pos, idx, attrs: { uv: { size: 2, data: uv } } } });
const f32 = (bin: Uint8Array, r: { o: number; n: number }) => Array.from(new Float32Array(bin.slice(r.o, r.o + r.n * 4).buffer));
const u32 = (bin: Uint8Array, r: { o: number; n: number }) => Array.from(new Uint32Array(bin.slice(r.o, r.o + r.n * 4).buffer));

describe('Round 64: stand-in arrays in data.bin, not pipeline.json', () => {
  it('moves pos, idx and attributes into the binary, 4-byte aligned, and reads back the same numbers', () => {
    const bin = new Uint8Array([1, 2, 3, 4, 5, 6, 7]);
    const p = { frames: [{ steps: [step([0, 1.5, -2, 3, 4, 5, 6, 7, 8], [0, 1, 2], [0.25, 0.5, 1, 0, 0.75, 0.125])] }] };
    const { pipeline, bin: out, moved } = packProxies(p, bin);
    expect(Array.from(out.subarray(0, 7))).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const px = pipeline.frames[0].steps[0].proxy as unknown as {
      pos: { o: number; n: number };
      idx: { o: number; n: number };
      attrs: { uv: { size: number; data: { o: number; n: number } } };
    };
    expect(px.pos.o % 4).toBe(0);
    expect(px.pos.o).toBeGreaterThanOrEqual(8);
    expect(f32(out, px.pos)).toEqual([0, 1.5, -2, 3, 4, 5, 6, 7, 8]);
    expect(u32(out, px.idx)).toEqual([0, 1, 2]);
    expect(px.attrs.uv.size).toBe(2);
    expect(f32(out, px.attrs.uv.data)).toEqual([0.25, 0.5, 1, 0, 0.75, 0.125]);
    expect(moved).toBe((9 + 3 + 6) * 4);
    expect(Array.isArray(p.frames[0].steps[0].proxy.pos)).toBe(true);
  });
  it('stores equal arrays once, so a stand-in repeated in later frames gets the same reference (frames still compact)', () => {
    const p = { frames: [{ steps: [step([1, 2, 3], [0], [0, 0])] }, { steps: [step([1, 2, 3], [0], [0, 0])] }] };
    const { pipeline, moved } = packProxies(p, new Uint8Array(4));
    expect(JSON.stringify(pipeline.frames[0].steps[0])).toBe(JSON.stringify(pipeline.frames[1].steps[0]));
    expect(moved).toBe((3 + 1 + 2) * 4);
  });
  it('leaves a pipeline without stand-ins and its binary as they are', () => {
    const bin = new Uint8Array([9, 9]);
    const r = packProxies({ frames: [{ steps: [{ op: 'clear' }] }] }, bin);
    expect(r.bin).toBe(bin);
    expect(r.moved).toBe(0);
  });
});

describe('Round 64: post-processing passes', () => {
  it('meshes, instanced meshes and particles are the scene; every full-screen role is post-processing', () => {
    expect(isScenePass('meshes')).toBe(true);
    expect(isScenePass('meshes (instanced)')).toBe(true);
    expect(isScenePass('points (particles)')).toBe(true);
    for (const r of [
      'bloom / blur',
      'bloom (downsample)',
      'composite to screen',
      'composite to screen (with blue-noise dither)',
      'SMAA anti-aliasing',
      'full-screen pass',
      'downsample',
      'simulation step (GPGPU ping-pong)',
    ])
      expect(isScenePass(r)).toBe(false);
  });
});
