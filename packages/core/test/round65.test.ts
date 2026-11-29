import { describe, expect, it } from 'vitest';
import { costDrawSplit } from '../src/extract/index.ts';
import { type StandInInfo, standInKey } from '../src/replay/rebuild.ts';

const si = (material: number, buf: number, start: number, vertices: number, program = 'MeshStandardMaterial'): StandInInfo => ({
  material,
  program,
  mode: 4,
  instances: 0,
  vertices,
  standInVertices: Math.round(vertices / 4),
  kept: [],
  dropped: [],
  buf,
  draw: standInKey(material, buf, start, vertices),
});

describe('Round 65: objects inside one shared vertex buffer', () => {
  it('one key per draw: material, buffer, start and count', () => {
    expect(standInKey(3, 7, 0, 100)).not.toBe(standInKey(3, 7, 100, 100));
    expect(standInKey(3, 7, 0, 100)).toBe(standInKey(3, 7, 0, 100));
  });
  it('the buffer with the most stand-ins: its 3 biggest one at a time, the rest together', () => {
    const list = [si(1, 5, 0, 900), si(1, 5, 900, 300), si(2, 5, 1200, 5000), si(2, 5, 6200, 120), si(1, 5, 6320, 40), si(4, 9, 0, 99999)];
    const s = costDrawSplit(list);
    expect(s?.buf).toBe(5);
    expect(s?.total).toBe(5);
    expect(s?.top.map((t) => t.vertices)).toEqual([5000, 900, 300]);
    expect(s?.rest.length).toBe(2);
    expect(s?.restVertices).toBe(160);
  });
  it('a draw repeated in later frames counts once; outlines, boxes and buffers under 4 objects are left out', () => {
    const a = si(1, 5, 0, 900);
    expect(costDrawSplit([a, { ...a }, si(1, 5, 900, 10), si(1, 5, 910, 10)])).toBeNull();
    expect(costDrawSplit([si(1, 5, 0, 9, 'OutlineMaterial'), si(1, 5, 9, 9), si(1, 5, 18, 9), { ...si(1, 5, 27, 9), box: 'mode 1' }])).toBeNull();
  });
});
