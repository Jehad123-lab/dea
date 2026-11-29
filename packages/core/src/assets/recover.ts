// Asset fallback and recovery: what a capture saved is checked against what the network recorded, the missing files
// are fetched from their recorded URLs, and a corrupt / truncated / empty file is fetched once more without cache.
// Everything that comes back is validated by its own bytes (magic numbers, JSON parse, UTF-8) before DEA calls it good,
// so a kit never ships a PNG that is really an HTML error page.

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

/** What the run knows about one file: where it came from and where DEA put it. */
export interface AssetRecord {
  /** the recorded network URL (absent for files made locally, such as texture previews) */
  url?: string | null;
  /** the saved file, relative to the run folder (null when it was over the size cap) */
  file?: string | null;
  /** the byte count the network reported, when it did */
  bytes?: number | null;
  /** png, jpg, webp, ktx2, glb, gltf, exr, woff2, json, buf, mp3, mp4, js, css, glsl, binary */
  kind?: string | null;
}

export type AssetStatus = 'verified' | 'missing' | 'empty' | 'corrupt' | 'fetched_from_network' | 'recovered' | 'unrecoverable' | 'skipped';

export interface AssetCheck {
  /** the file, relative to the run folder (or the name DEA gave a file it fetched) */
  file: string | null;
  url: string | null;
  kind: string;
  status: AssetStatus;
  bytes: number;
  /** the recorded size, when the network named one */
  expected?: number;
  /** what was wrong, or how the file was repaired */
  detail?: string;
}

export interface RecoveryReport {
  /** files looked at */
  checked: number;
  verified: number;
  missing: number;
  corrupt: number;
  /** fetched because no file was saved */
  fetched: number;
  /** fetched again because the saved copy was empty or corrupt */
  recovered: number;
  unrecoverable: number;
  skipped: number;
  bytesFetched: number;
  ms: number;
  /** true when the kit's files changed on disk: the raw material of a rebuild */
  changed: boolean;
  files: AssetCheck[];
}

export interface RecoverOptions {
  /** the run folder every `file` is relative to */
  dir: string;
  assets: AssetRecord[];
  /** how bytes for a URL are obtained (default: fetch with a timeout, no cache) */
  fetchBytes?: (url: string, opts: { timeoutMs: number }) => Promise<Uint8Array>;
  /** per-request timeout (default 12 s) */
  timeoutMs?: number;
  /** at most this many network fetches (default 24) */
  maxFetch?: number;
  /** do not fetch a file bigger than this (default 40 MB) */
  maxBytes?: number;
  /** at most this many files checked (default 400) */
  maxCheck?: number;
  /** check and report only; touch nothing on disk */
  dryRun?: boolean;
  /** fetch files the run never saved (a file over the size cap); default true */
  fetchMissing?: boolean;
  onProgress?: (s: string) => void;
}

const KINDS: Record<string, string> = {
  png: 'png',
  jpg: 'jpg',
  jpeg: 'jpg',
  webp: 'webp',
  ktx2: 'ktx2',
  basis: 'ktx2',
  glb: 'glb',
  gltf: 'gltf',
  bin: 'buf',
  buf: 'buf',
  exr: 'exr',
  hdr: 'exr',
  woff2: 'woff2',
  woff: 'woff2',
  json: 'json',
  mp3: 'mp3',
  mp4: 'mp4',
  webm: 'mp4',
  js: 'js',
  mjs: 'js',
  css: 'css',
  glsl: 'glsl',
  vert: 'glsl',
  frag: 'glsl',
  wasm: 'wasm',
  svg: 'svg',
};

/** The kind of file a name or URL points at, from its extension. */
export function sniffKind(nameOrUrl: string): string {
  let path = nameOrUrl;
  try {
    path = new URL(nameOrUrl).pathname;
  } catch {
    /* a plain file name */
  }
  const ext = (path.split('?')[0].split('#')[0].split('.').pop() ?? '').toLowerCase();
  return KINDS[ext] ?? '';
}

const startsWith = (b: Uint8Array, sig: number[], at = 0): boolean => {
  if (b.length < at + sig.length) return false;
  for (let i = 0; i < sig.length; i++) if (b[at + i] !== sig[i]) return false;
  return true;
};

const ascii = (b: Uint8Array, at: number, n: number) => Buffer.from(b.buffer, b.byteOffset + at, Math.min(n, Math.max(0, b.length - at))).toString('latin1');

/** Does a text file look like a web server's error page instead of the file that was asked for? */
export function looksLikeHtmlError(bytes: Uint8Array): boolean {
  const head = ascii(bytes, 0, 400).trim().toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html') || (head.startsWith('<?xml') && head.includes('<error'));
}

/** UTF-8 check without a dependency: a lone continuation or an impossible lead byte is not text. */
export function isUtf8(bytes: Uint8Array): boolean {
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    if (b < 0x80) {
      i++;
      continue;
    }
    let n = 0;
    if ((b & 0xe0) === 0xc0) n = 1;
    else if ((b & 0xf0) === 0xe0) n = 2;
    else if ((b & 0xf8) === 0xf0) n = 3;
    else return false;
    if (i + n >= bytes.length) return false;
    for (let k = 1; k <= n; k++) if ((bytes[i + k] & 0xc0) !== 0x80) return false;
    i += n + 1;
  }
  return true;
}

export interface Validation {
  ok: boolean;
  /** empty, html error page, wrong magic bytes, truncated JSON, ... */
  issue?: string;
  bytes: number;
}

/**
 * Validate a file by its own bytes: magic numbers for the binary formats DEA saves, a JSON parse for .json, and UTF-8
 * without an HTML error page for code, shaders and other text.
 */
export function validateBytes(kindOrFile: string, bytes: Uint8Array): Validation {
  const kind = KINDS[kindOrFile.toLowerCase()] ?? sniffKind(kindOrFile) ?? kindOrFile.toLowerCase();
  const bytesN = bytes.length;
  if (bytesN === 0) return { ok: false, issue: '0 bytes', bytes: 0 };
  const bad = (issue: string): Validation => ({ ok: false, issue, bytes: bytesN });
  switch (kind) {
    case 'png':
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? { ok: true, bytes: bytesN } : bad('not a PNG (no 89 50 4E 47 header)');
    case 'jpg':
      return startsWith(bytes, [0xff, 0xd8, 0xff]) ? { ok: true, bytes: bytesN } : bad('not a JPEG (no FF D8 FF header)');
    case 'webp':
      return ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP' ? { ok: true, bytes: bytesN } : bad('not a WebP (no RIFF....WEBP header)');
    case 'ktx2':
      return startsWith(bytes, [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a])
        ? { ok: true, bytes: bytesN }
        : bad('not a KTX2 file (no AB 4B 54 58 20 32 30 BB header)');
    case 'glb':
      if (ascii(bytes, 0, 4) !== 'glTF') return bad('not a GLB (no glTF magic)');
      if (bytesN < 12) return bad('truncated GLB (shorter than its 12-byte header)');
      return { ok: true, bytes: bytesN };
    case 'gltf':
    case 'json':
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        JSON.parse(text);
        return { ok: true, bytes: bytesN };
      } catch {
        return bad('not valid JSON');
      }
    case 'exr':
      return startsWith(bytes, [0x76, 0x2f, 0x31, 0x01]) ? { ok: true, bytes: bytesN } : bad('not an OpenEXR (no 76 2F 31 01 magic)');
    case 'woff2':
      return ascii(bytes, 0, 4) === 'wOF2' ? { ok: true, bytes: bytesN } : bad('not a WOFF2 (no wOF2 header)');
    case 'wasm':
      return startsWith(bytes, [0x00, 0x61, 0x73, 0x6d]) ? { ok: true, bytes: bytesN } : bad('not a wasm module (no 00 61 73 6D magic)');
    case 'mp3':
      return ascii(bytes, 0, 3) === 'ID3' || startsWith(bytes, [0xff, 0xfb]) || startsWith(bytes, [0xff, 0xf3])
        ? { ok: true, bytes: bytesN }
        : bad('not an MP3 (no ID3 or frame header)');
    case 'mp4':
      return ascii(bytes, 4, 4) === 'ftyp' ? { ok: true, bytes: bytesN } : bad('not an MP4 (no ftyp box)');
    case 'svg':
      return /<svg[\s>]/i.test(ascii(bytes, 0, 600)) ? { ok: true, bytes: bytesN } : bad('not an SVG');
    case 'js':
    case 'css':
    case 'glsl':
      if (looksLikeHtmlError(bytes)) return bad('an HTML page, not the file that was asked for');
      return isUtf8(bytes) ? { ok: true, bytes: bytesN } : bad('not valid UTF-8 text');
    case 'buf':
    default:
      // unknown binary: it must have content and must not be a server's error page
      if (looksLikeHtmlError(bytes)) return bad('an HTML page, not the binary that was asked for');
      return { ok: true, bytes: bytesN };
  }
}

/** Validate a file on disk. */
export async function validateFile(dir: string, file: string, kind?: string | null): Promise<Validation> {
  try {
    const full = safeJoin(dir, file);
    const s = await stat(full);
    if (!s.isFile()) return { ok: false, issue: 'not a file', bytes: 0 };
    const bytes = new Uint8Array(await readFile(full));
    const v = validateBytes(kind || file, bytes);
    return { ...v, bytes: bytes.length };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return { ok: false, issue: code === 'ENOENT' ? 'not on disk' : String((e as Error).message).slice(0, 120), bytes: 0 };
  }
}

/**
 * A path inside `dir`, or null: an asset's name comes from the network, so `../` and absolute paths must not escape the
 * run folder, and a name is stripped to a safe file name.
 */
export function safeJoin(dir: string, file: string): string {
  const root = resolve(dir);
  const cleaned = file
    .split(/[\\/]+/)
    .filter((p) => p && p !== '.' && p !== '..')
    .join(sep);
  const full = resolve(root, cleaned);
  if (full !== root && !full.startsWith(root + sep)) throw new Error(`refused a path outside the run folder: ${file}`);
  return full;
}

/** A safe file name for a file DEA fetches itself, so two URLs never collide and nothing escapes the folder. */
export function fetchFileName(url: string, index: number): string {
  let base = 'file';
  try {
    base = basename(new URL(url).pathname) || 'file';
  } catch {
    /* keep */
  }
  return `assets/network/${String(index).padStart(3, '0')}-${base.replace(/[^\w.-]+/g, '_').slice(-80)}`;
}

const defaultFetch = async (url: string, opts: { timeoutMs: number }): Promise<Uint8Array> => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { 'cache-control': 'no-cache', pragma: 'no-cache' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    if (looksLikeHtmlError(buf)) throw new Error('the server answered with an HTML page');
    return buf;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Compare what was saved against what the network recorded, fetch what is missing from its recorded URL, and repair an
 * empty or corrupt copy with one cache-less re-fetch. Never throws for one bad file: each one lands in the report with a
 * status, so a run can say exactly what it could and could not put back.
 */
export async function inspectAndRecoverAssets(opts: RecoverOptions): Promise<RecoveryReport> {
  const t0 = Date.now();
  const maxFetch = opts.maxFetch ?? 24;
  const maxBytes = opts.maxBytes ?? 40 * 1024 * 1024;
  const maxCheck = opts.maxCheck ?? 400;
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const fetchBytes = opts.fetchBytes ?? defaultFetch;
  const list = opts.assets.slice(0, maxCheck);
  const files: AssetCheck[] = [];
  let fetched = 0;
  let recovered = 0;
  let bytesFetched = 0;
  const add = (c: AssetCheck) => {
    files.push(c);
    return c;
  };
  const save = async (file: string, bytes: Uint8Array) => {
    if (opts.dryRun) return;
    const full = safeJoin(opts.dir, file);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, bytes);
  };
  const fetchOne = async (url: string, index: number, kind: string): Promise<{ bytes: Uint8Array; file: string } | { error: string }> => {
    try {
      const bytes = await fetchBytes(url, { timeoutMs });
      if (bytes.length > maxBytes) return { error: `the file is ${(bytes.length / 1e6).toFixed(1)} MB, over the ${Math.round(maxBytes / 1e6)} MB cap` };
      const v = validateBytes(kind || url, bytes);
      if (!v.ok) return { error: `the fetched file is still bad (${v.issue})` };
      bytesFetched += bytes.length;
      const file = fetchFileName(url, index);
      await save(file, bytes);
      return { bytes, file };
    } catch (e) {
      return {
        error: String((e as Error).message)
          .split('\n')[0]
          .slice(0, 160),
      };
    }
  };

  for (const [i, a] of list.entries()) {
    const kind = a.kind ?? sniffKind(a.file ?? a.url ?? '');
    const url = a.url ?? null;
    const file = a.file ?? null;
    if (!file && !url) {
      add({ file, url, kind, status: 'skipped', bytes: 0, detail: 'no saved file and no URL to fetch' });
      continue;
    }
    if (file) {
      const v = await validateFile(opts.dir, file, kind || null);
      if (v.ok) {
        const expected = typeof a.bytes === 'number' && a.bytes > 0 ? a.bytes : undefined;
        // a saved file much shorter than the network said is truncated, even when its head is right
        if (expected && v.bytes < expected * 0.6) {
          add({ file, url, kind, status: 'corrupt', bytes: v.bytes, expected, detail: `truncated: ${v.bytes} of ${expected} bytes` });
        } else {
          add({ file, url, kind, status: 'verified', bytes: v.bytes, ...(expected ? { expected } : {}) });
          continue;
        }
      } else {
        add({
          file,
          url,
          kind,
          status: v.issue === 'not on disk' ? 'missing' : v.bytes === 0 ? 'empty' : 'corrupt',
          bytes: v.bytes,
          ...(a.bytes ? { expected: a.bytes } : {}),
          detail: v.issue,
        });
      }
      const last = files[files.length - 1];
      // repair: one fetch from the recorded URL, cache off, back to the same file
      if (url && !opts.dryRun) {
        if (fetched + recovered >= maxFetch) {
          last.status = 'unrecoverable';
          last.detail = `${last.detail}; not fetched: the ${maxFetch} fetch cap is reached`;
          continue;
        }
        const got = await fetchOne(url, i + 1, kind);
        if ('error' in got) {
          last.status = 'unrecoverable';
          last.detail = `${last.detail}; re-fetch failed: ${got.error}`;
          continue;
        }
        await save(file, got.bytes).catch(() => {});
        recovered++;
        last.status = 'recovered';
        last.bytes = got.bytes.length;
        last.detail = `${last.detail}; fetched again without cache (${got.bytes.length} bytes, ${kind || 'validated'})`;
        continue;
      }
      if (!url) {
        last.status = 'unrecoverable';
        last.detail = `${last.detail}; no recorded URL to fetch it from`;
      }
      continue;
    }
    // no saved file but a recorded URL: the file was over the cap or the save failed
    if (!url || opts.fetchMissing === false) {
      add({ file, url, kind, status: 'skipped', bytes: 0, detail: 'no saved file' });
      continue;
    }
    if (fetched + recovered >= maxFetch) {
      add({ file, url, kind, status: 'missing', bytes: 0, detail: `not fetched: the ${maxFetch} fetch cap is reached` });
      continue;
    }
    const got = await fetchOne(url, i + 1, kind);
    if ('error' in got) {
      add({ file, url, kind, status: 'unrecoverable', bytes: 0, detail: got.error });
      continue;
    }
    if (a.bytes && got.bytes.length < a.bytes * 0.6) {
      add({
        file: got.file,
        url,
        kind,
        expected: a.bytes,
        status: 'unrecoverable',
        bytes: got.bytes.length,
        detail: `the network served ${got.bytes.length} of ${a.bytes} bytes`,
      });
      continue;
    }
    fetched++;
    add({ file: got.file, url, kind, status: 'fetched_from_network', bytes: got.bytes.length, ...(a.bytes ? { expected: a.bytes } : {}) });
  }

  const count = (s: AssetStatus) => files.filter((f) => f.status === s).length;
  const report: RecoveryReport = {
    checked: files.length,
    verified: count('verified'),
    missing: count('missing'),
    corrupt: count('corrupt'),
    fetched: count('fetched_from_network'),
    recovered: count('recovered'),
    unrecoverable: count('unrecoverable'),
    skipped: count('skipped'),
    bytesFetched,
    ms: Date.now() - t0,
    changed: count('fetched_from_network') + count('recovered') > 0,
    files,
  };
  opts.onProgress?.(recoveryLine(report));
  return report;
}

/** One line a run can log: what was checked and what had to be put back. */
export function recoveryLine(r: RecoveryReport): string {
  const parts = [`${r.checked} asset file(s) checked`];
  if (r.verified) parts.push(`${r.verified} verified`);
  if (r.fetched) parts.push(`${r.fetched} fetched from the network`);
  if (r.recovered) parts.push(`${r.recovered} repaired`);
  if (r.unrecoverable) parts.push(`${r.unrecoverable} unrecoverable`);
  if (r.missing) parts.push(`${r.missing} missing`);
  if (r.skipped) parts.push(`${r.skipped} skipped`);
  return parts.join(', ');
}

/** True when the recovery changed bytes the kit is built from: the rebuild has to read them again. */
export function recoveryNeedsRebuild(r: RecoveryReport | null | undefined): boolean {
  return Boolean(r && (r.fetched > 0 || r.recovered > 0));
}

/** The report as markdown, for the run folder. */
export function renderRecoveryMd(r: RecoveryReport): string {
  const L = [
    '# Asset check and recovery',
    '',
    `- ${recoveryLine(r)}`,
    `- ${r.bytesFetched ? `${(r.bytesFetched / 1024).toFixed(0)} KB fetched; ` : ''}${r.ms} ms`,
    '- Every file is checked by its own bytes: magic number for a PNG/JPEG/WebP/KTX2/GLB/WOFF2/wasm/EXR/MP3/MP4, a JSON parse for .json, UTF-8 without an HTML error page for code and shaders.',
    '- A file shorter than 60% of the size the network reported counts as truncated, even when its head is right.',
    '',
  ];
  const bad = r.files.filter((f) => f.status !== 'verified' && f.status !== 'skipped');
  if (bad.length) {
    L.push('| file | status | bytes | what happened |', '|---|---|---|---|');
    for (const f of bad.slice(0, 80)) L.push(`| ${f.file ?? '–'} | ${f.status} | ${f.bytes}${f.expected ? ` / ${f.expected}` : ''} | ${f.detail ?? ''} |`);
    L.push('');
  } else L.push('Every saved file is valid.', '');
  return L.join('\n');
}

/** Total bytes of the files a report touched (for the run summary). */
export function recoveryBytes(r: RecoveryReport): number {
  return r.files.reduce((n, f) => n + f.bytes, 0);
}

/** Relative path of a file from a run folder, for display. */
export function relFile(dir: string, file: string): string {
  return relative(resolve(dir), resolve(dir, file));
}
