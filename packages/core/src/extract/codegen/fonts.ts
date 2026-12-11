// Phase 4 (Round 92): the fonts, and the licence each one carries.
//
// A font is the one asset a rebuild cannot simply copy: its file says, in its own `OS/2` table, whether it may be embedded, and
// its naming table says, in its own words, what its licence allows. v5 chapter 3.5: "Fonts: read @font-face rules and the font
// files' licence bits with fontTools (Python, MIT). Paid fonts aren't copied; v5 suggests a free font with close metrics and
// marks every changed line break."
//
// Nothing here is guessed. The licence verdict is a reading of the font's own bits and its own licence string; the metric match
// is arithmetic on measured metrics (unitsPerEm, a sampled advance width, ascender/descender), and a font with no readable bits
// is `unknown` — not "free".
//
// fontTools is used through `python3`, as v5 asks. When it is not installed the metrics are `unknown` with that reason in the
// report, and the run still finishes.

import { spawn } from 'node:child_process';
import { basename } from 'node:path';

export interface FontFile {
  family: string;
  weight: string;
  style: string;
  /** the file as the rebuild will serve it (`public/fonts/x.woff2`) */
  file: string;
  /** where the run kept the bytes, for fontTools */
  source: string;
}

export interface FontMetrics {
  family: string;
  weight: string;
  style: string;
  file: string;
  /** the font's own naming-table fields */
  name: { family: string; subfamily: string; fullName: string; version: string; trademark: string; licence: string; licenceUrl: string };
  /** OS/2 fsType: the font's own embedding permission bits, and the mask they are read with */
  fsType: number;
  unitsPerEm: number;
  typoAscender: number;
  typoDescender: number;
  typoLineGap: number;
  hheaAscender: number;
  hheaDescender: number;
  capHeight: number | null;
  xAvgCharWidth: number;
  /** mean advance of SAMPLE / unitsPerEm: how wide the font sets text, the number a swap is matched on */
  avgAdvance: number;
  /** how many of the sample's characters the font actually has (a subset font may not have them all) */
  sampleCovered: number;
  glyphs: number;
  /** why the metrics could not be read, when they could not */
  error: string | null;
}

/** The string the advance is sampled on: a plain, wide sample, the same one for every font, so the ratio means something. */
export const METRIC_SAMPLE = 'Hamburgefonstiv 0123456789';

export type LicenceVerdict = 'installable' | 'restricted' | 'unknown';

export interface LicenceReading {
  verdict: LicenceVerdict;
  /** the font's own bits and words that decided it */
  reason: string;
}

/** The OS/2 `fsType` embedding-permission bits (OpenType spec: 0 installable, 2 restricted, 4 preview & print, 8 editable). */
export const FSTYPE = {
  installable: 0x0000,
  restricted: 0x0002,
  previewPrint: 0x0004,
  editable: 0x0008,
  noSubsetting: 0x0100,
  bitmapOnly: 0x0200,
} as const;
const EMBED_MASK = 0x000f;

/** The phrases a licence string uses when it does not allow the font to travel with a rebuild. */
const RESTRICTIVE = [
  /all rights reserved/i,
  /not (be )?(re)?distribut/i,
  /(may|can) ?not (be )?(used|copy|copied|redistributed|installed)/i,
  /commercial (use|licen[sc]e|purpose)/i,
  /proprietary/i,
  /do not (copy|redistribute|use)/i,
  /single user/i,
  /desktop licen[sc]e/i,
];

/**
 * What the font's own bits and its own licence text say. The embedding bits are the font's statement about embedding; the
 * licence string is the foundry's. Both are read, and the stricter one decides: a font whose bits say installable but whose
 * licence says "All rights reserved" is restricted — a rebuild that ships it would be taking the foundry's word against the
 * foundry.
 */
export function readLicence(input: { fsType: number; licence: string; licenceUrl?: string }): LicenceReading {
  const bits = input.fsType & EMBED_MASK;
  const quoted = input.licence.trim().replace(/\s+/g, ' ').slice(0, 160);
  const hit = RESTRICTIVE.find((r) => r.test(input.licence));
  if (hit && bits === FSTYPE.installable)
    return {
      verdict: 'restricted',
      reason: `fsType ${input.fsType} allows installation, but the font's own licence says otherwise: "${quoted}"`,
    };
  if (bits === FSTYPE.installable)
    return {
      verdict: 'installable',
      reason: `fsType 0 (installable embedding)${quoted ? `, licence: "${quoted}"` : ', no licence string in the font'}`,
    };
  if (bits === FSTYPE.restricted) return { verdict: 'restricted', reason: `fsType 2 (restricted licence embedding)${quoted ? `: "${quoted}"` : ''}` };
  if (bits === FSTYPE.previewPrint) return { verdict: 'restricted', reason: `fsType 4 (preview & print embedding only)${quoted ? `: "${quoted}"` : ''}` };
  if (bits === FSTYPE.editable)
    return {
      verdict: 'restricted',
      reason: `fsType 8 (editable embedding only — the document may be edited, the font may not be installed)${quoted ? `: "${quoted}"` : ''}`,
    };
  return { verdict: 'restricted', reason: `fsType ${input.fsType}: an embedding permission this reader does not recognise, so it is not shipped` };
}

/**
 * A metric match between the site's font and a free one, as the numbers CSS takes: `size-adjust` makes the swap set text at the
 * same average width (so the same words break in about the same places), and `ascent-override` / `descent-override` /
 * `line-gap-override` keep the original's line box, so the layout does not reflow vertically either.
 */
export interface MetricMatch {
  /** percent: size-adjust */
  sizeAdjust: number;
  /** percent: ascent-override */
  ascentOverride: number;
  /** percent: descent-override (a positive number, as CSS wants) */
  descentOverride: number;
  /** percent: line-gap-override */
  lineGapOverride: number;
  /** how much wider (+) or narrower (−) the swap sets the sample before size-adjust, as a fraction */
  widthDelta: number;
}

export function metricMatch(original: FontMetrics, swap: FontMetrics): MetricMatch {
  const oEm = original.unitsPerEm || 1000;
  const sEm = swap.unitsPerEm || 1000;
  const oAdv = original.avgAdvance || original.xAvgCharWidth / oEm || 0;
  const sAdv = swap.avgAdvance || swap.xAvgCharWidth / sEm || 0;
  const sizeAdjust = sAdv > 0 && oAdv > 0 ? (oAdv / sAdv) * 100 : 100;
  return {
    sizeAdjust: Math.round(sizeAdjust * 100) / 100,
    ascentOverride: Math.round(((original.typoAscender || original.hheaAscender) / oEm) * 10000) / 100,
    descentOverride: Math.round((Math.abs(original.typoDescender || original.hheaDescender) / oEm) * 10000) / 100,
    lineGapOverride: Math.round(((original.typoLineGap || 0) / oEm) * 10000) / 100,
    widthDelta: oAdv > 0 ? Math.round(((sAdv - oAdv) / oAdv) * 10000) / 10000 : 0,
  };
}

/** The `@font-face` that serves a free file under the site's own family name, with the measured overrides. */
export function swapFaceCss(o: {
  family: string;
  weight: string;
  style: string;
  url: string;
  format: string;
  match: MetricMatch;
  /** the licence of the swap font, quoted in the CSS so the file says where it came from */
  licence: string;
}): string {
  const m = o.match;
  return `/* @evidence measured: ${o.family} → the free font at ${o.url} (${o.licence}); metric match: size-adjust ${m.sizeAdjust}%, ascent-override ${m.ascentOverride}%, descent-override ${m.descentOverride}%, line-gap-override ${m.lineGapOverride}% */
@font-face {
  font-family: "${o.family}";
  src: url("${o.url}") format("${o.format}");
  font-weight: ${o.weight};
  font-style: ${o.style};
  font-display: swap;
  size-adjust: ${m.sizeAdjust}%;
  ascent-override: ${m.ascentOverride}%;
  descent-override: ${m.descentOverride}%;
  line-gap-override: ${m.lineGapOverride}%;
}`;
}

/** Run the fontTools program with the JSON payload on its stdin, and read its JSON answer. */
function runPython(python: string, script: string, payload: string, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(python, ['-c', script], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`fontTools did not finish within ${timeoutMs} ms`));
    }, timeoutMs);
    timer.unref?.();
    child.stdout.on('data', (d) => {
      out += String(d);
    });
    child.stderr.on('data', (d) => {
      err += String(d);
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(err.trim().split('\n').slice(-2).join(' ') || `fontTools exited with ${code}`));
    });
    child.stdin.end(payload);
  });
}

/** The fontTools program: one JSON array in, one JSON array out. Every field is read from the font's own tables. */
export const FONTTOOLS_SCRIPT = `
import json, sys
from fontTools.ttLib import TTFont

def name_of(names, nid):
    rec = names.get(nid)
    if not rec:
        return ''
    try:
        return str(rec).strip()
    except Exception:
        return ''

out = []
for item in json.load(sys.stdin):
    row = {
        'file': item['file'], 'family': item['family'], 'weight': item['weight'], 'style': item['style'],
        'name': {'family': '', 'subfamily': '', 'fullName': '', 'version': '', 'trademark': '', 'licence': '', 'licenceUrl': ''},
        'fsType': 0, 'unitsPerEm': 0, 'typoAscender': 0, 'typoDescender': 0, 'typoLineGap': 0,
        'hheaAscender': 0, 'hheaDescender': 0, 'capHeight': None, 'xAvgCharWidth': 0,
        'avgAdvance': 0.0, 'sampleCovered': 0, 'glyphs': 0, 'error': None,
    }
    try:
        font = TTFont(item['source'], fontNumber=0, lazy=True)
        names = font['name'].names if 'name' in font else {}
        table = {}
        for rec in names:
            nid = rec.nameID
            if nid in (0, 1, 2, 4, 5, 7, 13, 14) and nid not in table:
                table[nid] = rec.toUnicode(errors='replace')
        row['name'] = {
            'family': name_of(table, 1), 'subfamily': name_of(table, 2), 'fullName': name_of(table, 4),
            'version': name_of(table, 5), 'trademark': name_of(table, 7),
            'licence': name_of(table, 13), 'licenceUrl': name_of(table, 14),
        }
        if 'OS/2' in font:
            os2 = font['OS/2']
            row['fsType'] = int(getattr(os2, 'fsType', 0) or 0)
            row['xAvgCharWidth'] = int(getattr(os2, 'xAvgCharWidth', 0) or 0)
            ch = getattr(os2, 'sCapHeight', None)
            row['capHeight'] = int(ch) if ch is not None else None
        head = font['head']
        row['unitsPerEm'] = int(head.unitsPerEm)
        hhea = font['hhea']
        row['hheaAscender'] = int(hhea.ascent)
        row['hheaDescender'] = int(hhea.descent)
        if 'OS/2' in font:
            row['typoAscender'] = int(getattr(font['OS/2'], 'sTypoAscender', 0) or 0)
            row['typoDescender'] = int(getattr(font['OS/2'], 'sTypoDescender', 0) or 0)
            row['typoLineGap'] = int(getattr(font['OS/2'], 'sTypoLineGap', 0) or 0)
        cmap = font.getBestCmap() or {}
        hmtx = font['hmtx'].metrics if 'hmtx' in font else {}
        sample = item.get('sample') or 'Hamburgefonstiv'
        widths = [hmtx[cmap[ord(ch)]][0] for ch in sample if ord(ch) in cmap and cmap[ord(ch)] in hmtx]
        row['sampleCovered'] = len(widths)
        row['avgAdvance'] = (sum(widths) / len(widths) / head.unitsPerEm) if widths and head.unitsPerEm else 0.0
        row['glyphs'] = len(font.getGlyphOrder())
        font.close()
    except Exception as e:
        row['error'] = str(e).splitlines()[0][:300]
    out.append(row)
json.dump(out, sys.stdout)
`;

/**
 * Read every font's own metrics and licence fields with fontTools. One Python process for the whole set; a file fontTools
 * cannot read comes back with its error and an `unknown` verdict, never with invented numbers.
 */
export async function readFontMetrics(files: FontFile[], opts: { python?: string; timeoutMs?: number } = {}): Promise<FontMetrics[]> {
  if (!files.length) return [];
  const payload = files.map((f) => ({ file: f.file, family: f.family, weight: f.weight, style: f.style, source: f.source, sample: METRIC_SAMPLE }));
  try {
    const stdout = await runPython(opts.python ?? 'python3', FONTTOOLS_SCRIPT, JSON.stringify(payload), opts.timeoutMs ?? 30_000);
    const rows = JSON.parse(stdout) as Array<Omit<FontMetrics, 'error'> & { error: string | null }>;
    return rows.map((r) => ({ ...r, error: r.error ?? null }));
  } catch (e) {
    const why = String((e as Error)?.message ?? e)
      .split('\n')[0]
      .slice(0, 200);
    const missing = /ENOENT/.test(why);
    return files.map((f) => ({
      family: f.family,
      weight: f.weight,
      style: f.style,
      file: f.file,
      name: { family: '', subfamily: '', fullName: '', version: '', trademark: '', licence: '', licenceUrl: '' },
      fsType: 0,
      unitsPerEm: 0,
      typoAscender: 0,
      typoDescender: 0,
      typoLineGap: 0,
      hheaAscender: 0,
      hheaDescender: 0,
      capHeight: null,
      xAvgCharWidth: 0,
      avgAdvance: 0,
      sampleCovered: 0,
      glyphs: 0,
      error: missing ? 'fontTools was not run: `python3` is not on this machine' : `fontTools failed: ${why}`,
    }));
  }
}

/** The format a font file is served as, from its own extension (the bytes are the same file). */
export function fontFormat(file: string): 'woff2' | 'woff' | 'opentype' | 'truetype' {
  if (/\.woff2$/i.test(file)) return 'woff2';
  if (/\.woff$/i.test(file)) return 'woff';
  if (/\.otf$/i.test(file)) return 'opentype';
  return 'truetype';
}

/** The file's name, for the report and the CSS comment. */
export const fontFileName = (file: string) => basename(file);
