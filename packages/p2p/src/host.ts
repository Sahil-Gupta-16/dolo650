/**
 * packages/p2p/src/host.ts
 *
 * Starts a Git Smart HTTP server (clone + fetch + push) over a TCP socket.
 * The caller is responsible for providing `git` (isomorphic-git) and `fs`
 * (any isomorphic-git-compatible fs plugin) — this package only handles
 * network transport and the Git Smart HTTP wire protocol.
 *
 * Usage:
 *   import * as git from 'isomorphic-git';
 *   import FS from '@isomorphic-git/lightning-fs';
 *   const fs = new FS('myapp');
 *
 *   const { url, stop } = await startHosting({ git, fs, dir: '/myrepo', name: 'myrepo' });
 *   // share `url` via QR code; call stop() when done
 *
 * Dependencies (native — must be in the app's package.json for autolinking):
 *   react-native-tcp-socket
 *   @react-native-community/netinfo
 *   react-native-network-info
 */

import { Platform } from 'react-native';
import TcpSocket from 'react-native-tcp-socket';
import NetInfo from '@react-native-community/netinfo';
// @ts-ignore – no bundled types
import { NetworkInfo } from 'react-native-network-info';
import * as pako from 'pako';
// @ts-ignore
import sha1 from 'js-sha1';

const PORT = 7878;
const ANDROID_HOTSPOT_FALLBACK = '192.168.43.1';

// ─── Public types ─────────────────────────────────────────────────────────────

export interface HostOptions {
  /** isomorphic-git module imported by the caller */
  git: typeof import('isomorphic-git');
  /** isomorphic-git-compatible fs plugin */
  fs: any;
  /** Absolute path to the git repo directory on device */
  dir: string;
  /** Repo name used in the URL path, e.g. "myrepo" → http://ip:7878/myrepo.git */
  name: string;
}

export interface HostResult {
  /** Full URL peers can clone/push to */
  url: string;
  /** Same value — ready to encode as a QR code */
  qrValue: string;
  /** Stop and close the TCP server */
  stop: () => void;
  /**
   * Non-null when we couldn't detect a real IP (e.g. hotspot not yet active).
   * Show this message to the user before displaying the QR code.
   */
  hotspotNote: string | null;
}

// ─── Git object types ─────────────────────────────────────────────────────────

type GitType = 'commit' | 'tree' | 'blob' | 'tag';
const TYPE_ID: Record<GitType, number> = { commit: 1, tree: 2, blob: 3, tag: 4 };
const ID_TYPE: Record<number, GitType> = { 1: 'commit', 2: 'tree', 3: 'blob', 4: 'tag' };

// ─── Network ──────────────────────────────────────────────────────────────────

async function getLocalIP(): Promise<{ ip: string; hotspotNote: string | null }> {
  if (Platform.OS === 'android') {
    let ip: string | null = null;

    // react-native-network-info reads directly from the NIC — more reliable than NetInfo on Android 11+
    try { ip = await NetworkInfo.getIPV4Address(); } catch { /* not linked */ }

    // NetInfo fallback
    if (!ip) {
      const state = await NetInfo.fetch('wifi');
      ip = state.details && 'ipAddress' in state.details
        ? (state.details.ipAddress as string | null)
        : null;
    }

    if (ip) return { ip, hotspotNote: null };

    // Hotspot not active yet — use well-known fallback and warn user
    return {
      ip: ANDROID_HOTSPOT_FALLBACK,
      hotspotNote:
        'No active network found. Enable Mobile Hotspot first.\n' +
        'On Android 11+ the hotspot IP may differ — if clients cannot connect, use a shared WiFi router.',
    };
  }

  // iOS
  const state = await NetInfo.fetch('wifi');
  const ip = state.details && 'ipAddress' in state.details
    ? (state.details.ipAddress as string | null)
    : null;

  if (ip) {
    return {
      ip,
      hotspotNote: 'Enable Personal Hotspot and have peers join it before scanning.',
    };
  }
  throw new Error('No network. Enable Personal Hotspot or connect to WiFi.');
}

// ─── PKT-LINE helpers ─────────────────────────────────────────────────────────

function pktLine(data: string | Uint8Array): Buffer {
  const payload = typeof data === 'string' ? Buffer.from(data) : Buffer.from(data);
  const len = (payload.length + 4).toString(16).padStart(4, '0');
  return Buffer.concat([Buffer.from(len, 'ascii'), payload]);
}

const FLUSH = Buffer.from('0000', 'ascii');

// ─── Packfile builder ─────────────────────────────────────────────────────────

function encodeTypeSize(type: number, size: number): Buffer {
  const bytes: number[] = [];
  let first = ((type & 7) << 4) | (size & 0xf);
  size >>>= 4;
  if (size) first |= 0x80;
  bytes.push(first);
  while (size) {
    let b = size & 0x7f;
    size >>>= 7;
    if (size) b |= 0x80;
    bytes.push(b);
  }
  return Buffer.from(bytes);
}

async function buildPackfile(
  git: HostOptions['git'],
  fs: any,
  dir: string,
  tips: string[],
): Promise<Buffer> {
  // BFS to collect all reachable objects.
  // isomorphic-git parsed shapes:
  //   commit → { tree: string, parent: string[], ... }
  //   tree   → TreeEntry[]  (the array IS obj.object, not obj.object.entries)
  //   tag    → { object: string, type: string, tag: string, ... }
  const objects = new Map<string, GitType>();
  const queue = [...tips];
  while (queue.length) {
    const oid = queue.shift()!;
    if (objects.has(oid)) continue;
    let obj: any;
    try { obj = await git.readObject({ fs, dir, oid, format: 'parsed' }); } catch { continue; }
    objects.set(oid, obj.type);
    if (obj.type === 'commit') {
      if (obj.object.tree) queue.push(obj.object.tree);
      // parent is string[] (may be empty for root commits)
      for (const p of (obj.object.parent ?? [])) queue.push(p);
    } else if (obj.type === 'tree') {
      // obj.object is the array of tree entries directly
      for (const e of (Array.isArray(obj.object) ? obj.object : [])) {
        if (e.oid) queue.push(e.oid);
      }
    } else if (obj.type === 'tag') {
      // obj.object.object is the SHA the tag points to
      if (obj.object?.object) queue.push(obj.object.object);
    }
  }

  // Build pack body
  const chunks: Buffer[] = [];
  for (const [oid, type] of objects) {
    const { object: raw } = (await git.readObject({ fs, dir, oid, format: 'content' })) as any;
    const content: Buffer = raw instanceof Uint8Array ? Buffer.from(raw) : Buffer.from(raw);
    chunks.push(encodeTypeSize(TYPE_ID[type], content.length));
    chunks.push(Buffer.from(pako.deflate(content, { level: 6 })));
  }

  const header = Buffer.alloc(12);
  header.write('PACK', 0, 'ascii');
  header.writeUInt32BE(2, 4);
  header.writeUInt32BE(objects.size, 8);

  const body = Buffer.concat([header, ...chunks]);
  const checksum = Buffer.from((sha1 as any).array(body));
  return Buffer.concat([body, checksum]);
}

// ─── Packfile parser (receive-pack) ───────────────────────────────────────────

function decodeTypeSize(buf: Buffer, offset: number): { type: number; size: number; next: number } {
  let byte = buf[offset++];
  const type = (byte >> 4) & 7;
  let size = byte & 0xf;
  let shift = 4;
  while (byte & 0x80) {
    byte = buf[offset++];
    size |= (byte & 0x7f) << shift;
    shift += 7;
  }
  return { type, size, next: offset };
}


async function unpackObjects(git: HostOptions['git'], fs: any, dir: string, pack: Buffer): Promise<void> {
  if (pack.length < 12) return;
  if (pack.slice(0, 4).toString('ascii') !== 'PACK') throw new Error('Invalid packfile magic');
  const count = pack.readUInt32BE(8);
  let offset = 12;

  for (let i = 0; i < count; i++) {
    const { type, size, next } = decodeTypeSize(pack, offset);
    offset = next;

    // Copy bytes one-by-one into a fresh ArrayBuffer.
    // React Native Buffer polyfill + pako have view/byteOffset issues.
    const len = pack.length - offset;
    const fresh = new Uint8Array(len);
    for (let j = 0; j < len; j++) {
      fresh[j] = pack[offset + j];
    }
    console.log(`[GitLane/host] unpack obj ${i}: type=${type} size=${size} offset=${offset} first6=${Buffer.from(fresh.slice(0, 6)).toString('hex')}`);

    // Use pako.inflate one-shot (not streaming API — has bugs on Hermes).
    // This decompresses the entire input but stops at Z_STREAM_END.
    let data: Uint8Array;
    try {
      data = pako.inflate(fresh);
    } catch (e: any) {
      // If standard zlib inflate fails, try raw deflate (skip 2-byte zlib header)
      console.log(`[GitLane/host] zlib inflate failed, trying raw deflate: ${e.message}`);
      const rawInput = new Uint8Array(len - 2);
      for (let j = 0; j < rawInput.length; j++) {
        rawInput[j] = pack[offset + 2 + j];
      }
      data = pako.inflateRaw(rawInput);
    }
    console.log(`[GitLane/host] unpack obj ${i}: decompressed ${data.length} bytes`);

    // Advance offset: re-deflate the data to find the compressed size,
    // then add 2 (zlib header) + 4 (adler32 checksum) for zlib framing.
    const recompressed = pako.deflate(data);
    offset += recompressed.length;
    console.log(`[GitLane/host] unpack obj ${i}: recompressed=${recompressed.length} new offset=${offset}`);

    const buf = Buffer.from(data);
    if (type >= 1 && type <= 4) {
      await git.writeObject({ fs, dir, type: ID_TYPE[type], object: buf, format: 'content' } as any);
    } else {
      console.warn(`[GitLane/host] Skipping unsupported delta object type ${type}`);
    }
  }
}




// ─── HTTP helpers ─────────────────────────────────────────────────────────────

function httpResponse(status: number, text: string, headers: Record<string, string>, body: Buffer): Buffer {
  const h = {
    'Cache-Control': 'no-cache',
    'Connection': 'close',
    'Content-Length': String(body.length),
    ...headers,
  };
  const head = `HTTP/1.1 ${status} ${text}\r\n${Object.entries(h).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`;
  return Buffer.concat([Buffer.from(head, 'ascii'), body]);
}


// ─── Chunked transfer-encoding decoder ───────────────────────────────────────

/**
 * git push uses Transfer-Encoding: chunked (not Content-Length).
 * Each chunk on the wire looks like:  <hex-size>\r\n<data>\r\n
 * The final chunk is:                 0\r\n\r\n
 * We must strip the chunk framing before handing the body to the git handlers.
 */
function decodeChunked(raw: Buffer): { body: Buffer; complete: boolean } {
  const chunks: Buffer[] = [];
  let offset = 0;

  while (offset < raw.length) {
    const lineEnd = raw.indexOf('\r\n', offset);
    if (lineEnd === -1) return { body: Buffer.concat(chunks), complete: false }; // need more data

    const sizeLine = raw.slice(offset, lineEnd).toString('ascii').split(';')[0].trim();
    const chunkSize = parseInt(sizeLine, 16);
    if (isNaN(chunkSize)) return { body: Buffer.concat(chunks), complete: false };

    if (chunkSize === 0) return { body: Buffer.concat(chunks), complete: true }; // terminal chunk

    const dataStart = lineEnd + 2;
    const dataEnd = dataStart + chunkSize;
    if (dataEnd + 2 > raw.length) return { body: Buffer.concat(chunks), complete: false }; // partial chunk

    chunks.push(raw.slice(dataStart, dataEnd));
    offset = dataEnd + 2; // skip data + trailing \r\n
  }

  return { body: Buffer.concat(chunks), complete: false };
}

// ─── HTTP request parser ──────────────────────────────────────────────────────

interface ParsedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: Buffer;
  complete: boolean;
}

function parseHTTP(raw: Buffer): ParsedRequest | null {
  const sep = raw.indexOf('\r\n\r\n');
  if (sep === -1) return null;

  const headerSection = raw.slice(0, sep).toString('ascii');
  const lines = headerSection.split('\r\n');
  const [method = '', fullPath = '/'] = (lines[0] ?? '').split(' ');
  const [path = '/', qs = ''] = fullPath.split('?');

  const query: Record<string, string> = {};
  for (const p of qs.split('&').filter(Boolean)) {
    const i = p.indexOf('=');
    if (i !== -1) query[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1));
  }

  const headers: Record<string, string> = {};
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].indexOf(':');
    if (c !== -1) headers[lines[i].slice(0, c).toLowerCase().trim()] = lines[i].slice(c + 1).trim();
  }

  const rawBody = raw.slice(sep + 4);

  // Chunked transfer encoding (used by git push)
  const te = (headers['transfer-encoding'] ?? '').toLowerCase();
  console.log('[GitLane/host] parseHTTP transfer-encoding:', JSON.stringify(te), 'content-length:', headers['content-length']);
  if (te.includes('chunked')) {
    console.log('[GitLane/host] Decoding chunked body, raw length:', rawBody.length);
    const { body, complete } = decodeChunked(rawBody);
    console.log('[GitLane/host] Chunked decoded body length:', body.length, 'complete:', complete);
    return { method, path, query, headers, body, complete };
  }

  // Regular Content-Length body
  const contentLength = parseInt(headers['content-length'] ?? '0', 10);
  const body = rawBody;
  const complete = isNaN(contentLength) || body.length >= contentLength;

  return { method, path, query, headers, body, complete };
}



// ─── Git route handlers ───────────────────────────────────────────────────────

async function listRefs(git: HostOptions['git'], fs: any, dir: string) {
  const refs: Array<{ sha: string; ref: string }> = [];
  try {
    refs.push({ sha: await git.resolveRef({ fs, dir, ref: 'HEAD' }), ref: 'HEAD' });
  } catch { /* empty repo */ }
  for (const b of await git.listBranches({ fs, dir })) {
    const sha = await git.resolveRef({ fs, dir, ref: b }).catch(() => null);
    if (sha) refs.push({ sha, ref: `refs/heads/${b}` });
  }
  for (const t of await git.listTags({ fs, dir })) {
    const sha = await git.resolveRef({ fs, dir, ref: t }).catch(() => null);
    if (sha) refs.push({ sha, ref: `refs/tags/${t}` });
  }
  return refs;
}

async function handleUploadPackInfo(git: HostOptions['git'], fs: any, dir: string): Promise<Buffer> {
  console.log('[GitLane/host] GET info/refs upload-pack');
  const caps = 'side-band-64k ofs-delta no-progress agent=gitlane/1.0';
  const refs = await listRefs(git, fs, dir);
  const lines = refs.map((r, i) =>
    pktLine(i === 0 ? `${r.sha} ${r.ref}\0${caps}\n` : `${r.sha} ${r.ref}\n`)
  );
  const body = Buffer.concat([pktLine('# service=git-upload-pack\n'), FLUSH, ...lines, FLUSH]);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-advertisement' }, body);
}

async function handleUploadPack(git: HostOptions['git'], fs: any, dir: string, body: Buffer): Promise<Buffer> {
  console.log('[GitLane/host] POST git-upload-pack');
  const wants: string[] = [];
  let i = 0;
  while (i + 4 <= body.length) {
    const len = parseInt(body.slice(i, i + 4).toString('ascii'), 16);
    if (!len) break;
    const line = body.slice(i + 4, i + len).toString().trim();
    i += len;
    if (line.startsWith('want ')) wants.push(line.slice(5, 45));
    else if (line === 'done') break;
  }
  if (!wants.length) return httpResponse(400, 'Bad Request', {}, Buffer.from('no wants'));

  const pack = await buildPackfile(git, fs, dir, wants);
  const CHUNK = 65519;
  const parts: Buffer[] = [pktLine('NAK\n')];
  for (let o = 0; o < pack.length; o += CHUNK) {
    parts.push(pktLine(Buffer.concat([Buffer.from([0x01]), pack.slice(o, o + CHUNK)])));
  }
  parts.push(FLUSH);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-result' }, Buffer.concat(parts));
}

async function handleReceivePackInfo(git: HostOptions['git'], fs: any, dir: string): Promise<Buffer> {
  console.log('[GitLane/host] GET info/refs receive-pack');
  const caps = 'delete-refs agent=gitlane/1.0';
  const refs = await listRefs(git, fs, dir);
  let lines: Buffer[];
  if (refs.length === 0) {
    lines = [pktLine(`${'0'.repeat(40)} capabilities\0${caps}\n`)];
  } else {
    lines = refs.map((r, i) => pktLine(i === 0 ? `${r.sha} ${r.ref}\0${caps}\n` : `${r.sha} ${r.ref}\n`));
  }
  const body = Buffer.concat([pktLine('# service=git-receive-pack\n'), FLUSH, ...lines, FLUSH]);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-advertisement' }, body);
}

async function handleReceivePack(git: HostOptions['git'], fs: any, dir: string, body: Buffer): Promise<Buffer> {
  console.log('[GitLane/host] POST git-receive-pack');
  console.log('[GitLane/host] body length:', body.length);
  console.log('[GitLane/host] body first 60 bytes (hex):', body.slice(0, 60).toString('hex'));
  console.log('[GitLane/host] body first 60 bytes (ascii):', body.slice(0, 60).toString('ascii').replace(/[^\x20-\x7e]/g, '.'));
  const updates: Array<{ oldSha: string; newSha: string; ref: string }> = [];
  let offset = 0;

  // Parse ref-update commands
  while (offset + 4 <= body.length) {
    const lenHex = body.slice(offset, offset + 4).toString('ascii');
    if (lenHex === '0000') { offset += 4; break; }
    const len = parseInt(lenHex, 16);
    if (isNaN(len) || len < 4) break;
    const line = body.slice(offset + 4, offset + len).toString('utf8').trim().split('\0')[0];
    offset += len;
    const parts = line.split(' ');
    if (parts.length >= 3) updates.push({ oldSha: parts[0], newSha: parts[1], ref: parts[2] });
  }

  console.log('[GitLane/host] parsed updates:', updates.length, updates);
  console.log('[GitLane/host] packfile offset:', offset, 'remaining:', body.length - offset);
  if (offset < body.length) {
    const packSlice = body.slice(offset);
    console.log('[GitLane/host] pack first 20 bytes (hex):', packSlice.slice(0, 20).toString('hex'));
    console.log('[GitLane/host] pack first 4 bytes (ascii):', packSlice.slice(0, 4).toString('ascii'));
  }

  // Unpack the packfile that follows the commands
  if (offset < body.length) {
    await unpackObjects(git, fs, dir, body.slice(offset));
  }

  // Update refs
  const ZERO = '0'.repeat(40);
  for (const { newSha, ref } of updates) {
    if (newSha === ZERO) {
      await git.deleteRef({ fs, dir, ref }).catch(() => { });
    } else {
      await git.writeRef({ fs, dir, ref, value: newSha, force: true });
    }
  }

  const result = [pktLine('unpack ok\n'), ...updates.map(({ ref }) => pktLine(`ok ${ref}\n`)), FLUSH];
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-result' }, Buffer.concat(result));
}

// ─── TCP server ───────────────────────────────────────────────────────────────

function startServer(opts: HostOptions, ip: string): Promise<() => void> {
  const { git, fs, dir, name } = opts;

  return new Promise((resolve, reject) => {
    const buffers = new Map<object, Buffer>();

    const server = TcpSocket.createServer(async (socket) => {
      socket.on('data', async (chunk: Buffer | string) => {
        const prev = buffers.get(socket) ?? Buffer.alloc(0);
        const incoming = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
        const data = Buffer.concat([prev, incoming]);
        buffers.set(socket, data);

        const req = parseHTTP(data);
        if (!req || !req.complete) return; // wait for more data
        buffers.delete(socket);

        // Strip leading /<name> or /<name>.git from path
        const endpoint = req.path.replace(new RegExp(`^\\/${name}(\\.git)?`), '');
        console.log(`[GitLane/host] ${req.method} ${req.path} → endpoint: "${endpoint}"`);

        let res: Buffer;
        try {
          if (req.method === 'GET' && endpoint === '/info/refs' && req.query['service'] === 'git-upload-pack') {
            res = await handleUploadPackInfo(git, fs, dir);
          } else if (req.method === 'POST' && endpoint === '/git-upload-pack') {
            res = await handleUploadPack(git, fs, dir, req.body);
          } else if (req.method === 'GET' && endpoint === '/info/refs' && req.query['service'] === 'git-receive-pack') {
            res = await handleReceivePackInfo(git, fs, dir);
          } else if (req.method === 'POST' && endpoint === '/git-receive-pack') {
            res = await handleReceivePack(git, fs, dir, req.body);
          } else {
            res = httpResponse(404, 'Not Found', {}, Buffer.from(`Unknown endpoint: ${endpoint}`));
          }
        } catch (e: any) {
          console.error('[GitLane/host] Handler error:', e);
          res = httpResponse(500, 'Internal Server Error', {}, Buffer.from(e?.message ?? 'error'));
        }

        socket.write(res, 'binary', () => socket.destroy());
      });

      socket.on('error', () => buffers.delete(socket));
      socket.on('close', () => buffers.delete(socket));
    });

    server.on('error', reject);
    server.listen({ port: PORT, host: '0.0.0.0' }, () => {
      console.log(`[GitLane/host] Listening on ${ip}:${PORT}`);
      resolve(() => server.close());
    });
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function startHosting(opts: HostOptions): Promise<HostResult> {
  const { ip, hotspotNote } = await getLocalIP();
  const stop = await startServer(opts, ip);
  const url = `http://${ip}:${PORT}/${opts.name}.git`;
  console.log(`[GitLane/host] URL: ${url}`);
  return { url, qrValue: url, stop, hotspotNote };
}