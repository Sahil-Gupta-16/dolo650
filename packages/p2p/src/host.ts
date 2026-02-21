/**
 * packages/p2p/src/host.ts
 *
 * Starts a Git Smart HTTP server (clone + fetch + push) and returns
 * the URL + QR payload to the caller.
 *
 * Caller:
 *   const { url, qrValue, stop, hotspotNote } = await startHosting(fs, repoDir, repoName);
 *   if (hotspotNote) showDialog(hotspotNote);
 *   renderQRCode(qrValue);
 *   // later: stop()
 *
 * Dependencies:
 *   react-native-tcp-socket
 *   @react-native-community/netinfo
 *   react-native-network-info        ← for Android hotspot IP fallback
 *   pako
 *   js-sha1
 *
 * ⚠️  MEMORY WARNING:
 *   buildPackfile() loads the entire packfile into a single Buffer before
 *   sending it. React Native's JS engine (Hermes) typically crashes with
 *   OOM around 200-300MB. A proper fix would stream the packfile directly to the socket, but
 *   that is out of scope for the hackathon.
 */

import { Platform } from 'react-native';
import TcpSocket from 'react-native-tcp-socket';
import NetInfo from '@react-native-community/netinfo';
// @ts-ignore — react-native-network-info has no bundled types
import { NetworkInfo } from 'react-native-network-info';
import * as git from 'isomorphic-git';
import * as pako from 'pako';
// @ts-ignore
import sha1 from 'js-sha1';

const PORT = 7878;

/**
 * ⚠️  ANDROID HOTSPOT IP NOTE:
 * Android < 11 reliably uses 192.168.43.1 for the hotspot AP interface.
 * Android 11+ introduced subnet randomization — the IP can now be anything
 * like 192.168.x.1 or 10.x.x.1 and NetInfo sometimes returns null for it.
 *
 * Mitigation strategy (in order of reliability):
 *  1. Use NetworkInfo.getIPV4Address() from react-native-network-info,
 *     which reads directly from the network interface — more reliable than NetInfo.
 *  2. If that also returns null (hotspot not yet active), fall back to
 *     192.168.43.1 and show hotspotNote so user enables hotspot first.
 *  3. For the hackathon demo, prefer a shared WiFi router where NetInfo
 *     is 100% reliable and the IP randomization problem does not exist.
 */
const ANDROID_HOTSPOT_FALLBACK_IP = '192.168.43.1';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HostResult {
  url: string;
  qrValue: string;
  stop: () => void;
  hotspotNote: string | null;
}

type GitType = 'commit' | 'tree' | 'blob' | 'tag';
const TYPE_TO_ID: Record<GitType, number> = { commit: 1, tree: 2, blob: 3, tag: 4 };
const ID_TO_TYPE: Record<number, GitType> = { 1: 'commit', 2: 'tree', 3: 'blob', 4: 'tag' };

// ─── Network ──────────────────────────────────────────────────────────────────

async function getIP(): Promise<{ ip: string; hotspotNote: string | null }> {
  if (Platform.OS === 'android') {
    // Prefer react-native-network-info: reads directly from the network
    // interface and is more reliable than NetInfo on Android 11+ hotspots.
    let ip: string | null = null;
    try {
      ip = await NetworkInfo.getIPV4Address();
    } catch {
      // react-native-network-info not linked — fall through to NetInfo
    }

    // NetInfo fallback
    if (!ip) {
      const state = await NetInfo.fetch('wifi');
      ip = state.details && 'ipAddress' in state.details
        ? (state.details.ipAddress as string | null)
        : null;
    }

    if (ip) {
      return {
        ip,
        hotspotNote: ip === ANDROID_HOTSPOT_FALLBACK_IP
          ? null
          : 'Enable Mobile Hotspot so peers can connect offline, or ensure all devices share the same WiFi.',
      };
    }

    // No IP found — hotspot is probably not active yet
    return {
      ip: ANDROID_HOTSPOT_FALLBACK_IP,
      hotspotNote:
        'No active network found. Enable Mobile Hotspot in Settings then tap Continue.\n\n' +
        '(Note: on Android 11+ the hotspot IP may differ from the QR — ' +
        'if clients cannot connect, use a shared WiFi router instead.)',
    };
  }

  // iOS — Personal Hotspot cannot be enabled programmatically
  const state = await NetInfo.fetch('wifi');
  const ip = state.details && 'ipAddress' in state.details
    ? (state.details.ipAddress as string | null)
    : null;

  if (ip) {
    return {
      ip,
      hotspotNote:
        'Enable Personal Hotspot in Settings and have peers join it before scanning.',
    };
  }

  throw new Error('No network. Enable Personal Hotspot or connect to WiFi.');
}

// ─── PKT-LINE ─────────────────────────────────────────────────────────────────

function pktLine(data: string | Uint8Array): Buffer {
  const payload = typeof data === 'string' ? Buffer.from(data) : Buffer.from(data);
  const len = (payload.length + 4).toString(16).padStart(4, '0');
  return Buffer.concat([Buffer.from(len, 'ascii'), payload]);
}

const FLUSH = Buffer.from('0000', 'ascii');

// ─── Packfile — Build (upload-pack) ───────────────────────────────────────────

async function collectObjects(fs: any, dir: string, tips: string[]): Promise<Map<string, GitType>> {
  const seen = new Map<string, GitType>();
  const queue = [...tips];
  while (queue.length) {
    const oid = queue.shift()!;
    if (seen.has(oid)) continue;
    let obj: any;
    try { obj = await git.readObject({ fs, dir, oid, format: 'parsed' }); } catch { continue; }
    seen.set(oid, obj.type);
    if (obj.type === 'commit') {
      if (obj.object.tree) queue.push(obj.object.tree);
      queue.push(...(obj.object.parent ?? []));
    } else if (obj.type === 'tree') {
      for (const e of obj.object.entries ?? []) queue.push(e.oid);
    } else if (obj.type === 'tag') {
      if (obj.object.object) queue.push(obj.object.object);
    }
  }
  return seen;
}

function typeSizeHeader(type: number, size: number): Buffer {
  const bytes: number[] = [];
  let first = ((type & 7) << 4) | (size & 0xf);
  size >>>= 4;
  if (size) first |= 0x80;
  bytes.push(first);
  while (size) { let b = size & 0x7f; size >>>= 7; if (size) b |= 0x80; bytes.push(b); }
  return Buffer.from(bytes);
}

async function buildPackfile(fs: any, dir: string, objects: Map<string, GitType>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let count = 0;
  for (const [oid, type] of objects) {
    const { object: raw } = (await git.readObject({ fs, dir, oid, format: 'content' })) as any;
    const content = raw instanceof Uint8Array ? raw : Buffer.from(raw);
    chunks.push(typeSizeHeader(TYPE_TO_ID[type], content.length));
    chunks.push(Buffer.from(pako.deflate(content, { level: 6 })));
    count++;
  }
  const header = Buffer.alloc(12);
  header.write('PACK', 0, 'ascii');
  header.writeUInt32BE(2, 4);
  header.writeUInt32BE(count, 8);
  // ⚠️  Full packfile in memory — keep repos under 50MB for the demo
  const body = Buffer.concat([header, ...chunks]);
  return Buffer.concat([body, Buffer.from((sha1 as any).array(body))]);
}

// ─── Packfile — Parse (receive-pack) ──────────────────────────────────────────

function parseTypeSizeHeader(buf: Buffer, offset: number): { type: number; size: number; offset: number } {
  let byte = buf[offset++];
  const type = (byte >> 4) & 7;
  let size = byte & 0xf;
  let shift = 4;
  while (byte & 0x80) { byte = buf[offset++]; size |= (byte & 0x7f) << shift; shift += 7; }
  return { type, size, offset };
}

function inflateAt(buf: Buffer, offset: number): { data: Buffer; offset: number } {
  const inf = new pako.Inflate();
  inf.push(buf.slice(offset));
  const remaining = (inf as any).strm?.avail_in ?? 0;
  return { data: Buffer.from(inf.result as Uint8Array), offset: buf.length - remaining };
}

async function unpackObjects(fs: any, dir: string, pack: Buffer): Promise<void> {
  if (pack.slice(0, 4).toString('ascii') !== 'PACK') throw new Error('Invalid packfile magic');
  const count = pack.readUInt32BE(8);
  let offset = 12;
  for (let i = 0; i < count; i++) {
    const h = parseTypeSizeHeader(pack, offset);
    offset = h.offset;
    const { data, offset: next } = inflateAt(pack, offset);
    offset = next;
    if (h.type >= 1 && h.type <= 4) {
      await git.writeObject({ fs, dir, type: ID_TO_TYPE[h.type], object: data, format: 'content' } as any);
    } else {
      console.warn(`[GitLane/host] Unexpected delta type ${h.type}, skipped`);
    }
  }
}

// ─── HTTP Helpers ─────────────────────────────────────────────────────────────

function respond(status: number, text: string, headers: Record<string, string>, body: Buffer): Buffer {
  const h = { 'Cache-Control': 'no-cache', 'Connection': 'close', 'Content-Length': String(body.length), ...headers };
  const head = `HTTP/1.1 ${status} ${text}\r\n${Object.entries(h).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`;
  return Buffer.concat([Buffer.from(head, 'ascii'), body]);
}

function parseRequest(raw: Buffer): { method: string; path: string; query: Record<string, string>; headers: Record<string, string>; body: Buffer; done: boolean } | null {
  const sep = raw.indexOf('\r\n\r\n');
  if (sep === -1) return null;
  const lines = raw.slice(0, sep).toString('ascii').split('\r\n');
  const [method = '', fullPath = '/'] = lines[0].split(' ');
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
  const body = raw.slice(sep + 4);
  const expected = parseInt(headers['content-length'] ?? '0', 10);
  return { method, path, query, headers, body, done: isNaN(expected) || body.length >= expected };
}

// ─── Git Route Handlers ───────────────────────────────────────────────────────

async function listRefs(fs: any, dir: string): Promise<Array<{ sha: string; ref: string }>> {
  const refs: Array<{ sha: string; ref: string }> = [];
  try { refs.push({ sha: await git.resolveRef({ fs, dir, ref: 'HEAD' }), ref: 'HEAD' }); } catch {}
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

async function handleUploadPackInfoRefs(fs: any, dir: string): Promise<Buffer> {
  const caps = 'side-band-64k ofs-delta no-progress agent=gitlane/1.0';
  const refs = await listRefs(fs, dir);
  const lines = refs.map((r, i) => pktLine(i === 0 ? `${r.sha} ${r.ref}\0${caps}\n` : `${r.sha} ${r.ref}\n`));
  const body = Buffer.concat([pktLine('# service=git-upload-pack\n'), FLUSH, ...lines, FLUSH]);
  return respond(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-advertisement' }, body);
}

async function handleUploadPack(fs: any, dir: string, body: Buffer): Promise<Buffer> {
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
  if (!wants.length) return respond(400, 'Bad Request', {}, Buffer.from('no wants'));
  const objects = await collectObjects(fs, dir, wants);
  const pack = await buildPackfile(fs, dir, objects);
  const CHUNK = 65519;
  const parts: Buffer[] = [pktLine('NAK\n')];
  for (let o = 0; o < pack.length; o += CHUNK)
    parts.push(pktLine(Buffer.concat([Buffer.from([0x01]), pack.slice(o, o + CHUNK)])));
  parts.push(FLUSH);
  return respond(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-result' }, Buffer.concat(parts));
}

async function handleReceivePackInfoRefs(fs: any, dir: string): Promise<Buffer> {
  const caps = 'delete-refs agent=gitlane/1.0'; // no delta caps → client sends full objects only
  const refs = await listRefs(fs, dir);
  let lines: Buffer[];
  if (refs.length === 0) {
    lines = [pktLine(`${'0'.repeat(40)} capabilities\0${caps}\n`)];
  } else {
    lines = refs.map((r, i) => pktLine(i === 0 ? `${r.sha} ${r.ref}\0${caps}\n` : `${r.sha} ${r.ref}\n`));
  }
  const body = Buffer.concat([pktLine('# service=git-receive-pack\n'), FLUSH, ...lines, FLUSH]);
  return respond(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-advertisement' }, body);
}

async function handleReceivePack(fs: any, dir: string, body: Buffer): Promise<Buffer> {
  // 1. Parse ref-update commands
  const updates: Array<{ oldSha: string; newSha: string; ref: string }> = [];
  let offset = 0;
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

  // 2. Unpack packfile
  if (offset < body.length) await unpackObjects(fs, dir, body.slice(offset));

  // 3. Update refs (all-zeros newSha = delete)
  const ZERO = '0'.repeat(40);
  for (const { newSha, ref } of updates) {
    if (newSha === ZERO) await git.deleteRef({ fs, dir, ref }).catch(() => {});
    else await git.writeRef({ fs, dir, ref, value: newSha, force: true });
  }

  // 4. Respond
  const resultLines = [pktLine('unpack ok\n'), ...updates.map(({ ref }) => pktLine(`ok ${ref}\n`)), FLUSH];
  return respond(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-result' }, Buffer.concat(resultLines));
}

// ─── TCP Server ───────────────────────────────────────────────────────────────

function startServer(fs: any, repoDir: string, repoName: string, ip: string): Promise<() => void> {
  return new Promise((resolve, reject) => {
    const buffers = new Map<object, Buffer>();

    const server = TcpSocket.createServer(async (socket) => {
      socket.on('data', async (chunk) => {
        const prev = buffers.get(socket) ?? Buffer.alloc(0);
        const data = Buffer.concat([prev, typeof chunk === 'string' ? Buffer.from(chunk) : chunk]);
        buffers.set(socket, data);

        const req = parseRequest(data);
        if (!req || !req.done) return;
        buffers.delete(socket);

        const endpoint = req.path.replace(new RegExp(`^/${repoName}(\\.git)?`), '');

        let res: Buffer;
        try {
          if      (req.method === 'GET'  && endpoint === '/info/refs' && req.query['service'] === 'git-upload-pack')
            res = await handleUploadPackInfoRefs(fs, repoDir);
          else if (req.method === 'POST' && endpoint === '/git-upload-pack')
            res = await handleUploadPack(fs, repoDir, req.body);
          else if (req.method === 'GET'  && endpoint === '/info/refs' && req.query['service'] === 'git-receive-pack')
            res = await handleReceivePackInfoRefs(fs, repoDir);
          else if (req.method === 'POST' && endpoint === '/git-receive-pack')
            res = await handleReceivePack(fs, repoDir, req.body);
          else
            res = respond(404, 'Not Found', {}, Buffer.from('not found'));
        } catch (e: any) {
          res = respond(500, 'Error', {}, Buffer.from(e?.message ?? 'error'));
        }

        socket.write(res);
        socket.destroy();
      });

      socket.on('error', () => buffers.delete(socket));
      socket.on('close', () => buffers.delete(socket));
    });

    server.on('error', reject);
    server.listen({ port: PORT, host: '0.0.0.0' }, () => resolve(() => server.close()));
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function startHosting(
  fs: any,
  repoDir: string,
  repoName: string,
): Promise<HostResult> {
  const { ip, hotspotNote } = await getIP();
  const stop = await startServer(fs, repoDir, repoName, ip);
  const url = `http://${ip}:${PORT}/${repoName}.git`;
  return { url, qrValue: url, stop, hotspotNote };
}