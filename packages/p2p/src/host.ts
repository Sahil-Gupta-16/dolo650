import TcpSocket from 'react-native-tcp-socket';
import { NetworkInfo } from 'react-native-network-info';
import { Libgit2 } from 'react-native-libgit2';
import * as gitlib from '@repo/gitlib';

const TAG = '[p2p/host]';

// ─── Public types ─────────────────────────────────────────────────────────────

export interface HostOptions {
  dir: string;
  name: string;
}

export interface HostResult {
  url: string;
  qrValue: string;
  stop: () => void;
  hotspotNote?: string | null;
}

// ─── Network ──────────────────────────────────────────────────────────────────

async function getLocalIP(): Promise<{ ip: string; hotspotNote: string | null }> {
  const ip = await NetworkInfo.getIPV4Address();
  if (!ip) {
    throw new Error('No network. Connect to WiFi or enable Hotspot.');
  }
  return { ip, hotspotNote: null };
}

// ─── Uint8Array helpers ───────────────────────────────────────────────────────

function uint8ArrayToAsciiString(arr: Uint8Array): string {
  return Array.from(arr, (b) => String.fromCharCode(b)).join('');
}

function asciiStringToUint8Array(str: string): Uint8Array {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i);
  }
  return arr;
}

function concatUint8Arrays(...arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    arr[i] = binary.charCodeAt(i);
  }
  return arr;
}

// ─── PKT-LINE helpers ─────────────────────────────────────────────────────────

function pktLine(data: string | Uint8Array): Uint8Array {
  const payload = typeof data === 'string' ? asciiStringToUint8Array(data) : data;
  const len = (payload.length + 4).toString(16).padStart(4, '0');
  return concatUint8Arrays(asciiStringToUint8Array(len), payload);
}

const FLUSH = asciiStringToUint8Array('0000');

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

function httpResponse(
  status: number,
  text: string,
  headers: Record<string, string>,
  body: Uint8Array,
): Uint8Array {
  const h = {
    'Cache-Control': 'no-cache',
    'Connection': 'close',
    'Content-Length': String(body.length),
    ...headers,
  };
  const head =
    `HTTP/1.1 ${status} ${text}\r\n` +
    Object.entries(h).map(([k, v]) => `${k}: ${v}`).join('\r\n') +
    '\r\n\r\n';
  return concatUint8Arrays(asciiStringToUint8Array(head), body);
}

// ─── Chunked transfer-encoding decoder ───────────────────────────────────────

function decodeChunked(raw: Uint8Array): { body: Uint8Array; complete: boolean } {
  console.log(`${TAG} decodeChunked: raw.length=${raw.length}`);
  const chunks: Uint8Array[] = [];
  let offset = 0;
  let chunkCount = 0;

  while (offset < raw.length) {
    const lineEnd = (() => {
      for (let i = offset; i < raw.length - 1; i++) {
        if (raw[i] === 0x0d && raw[i + 1] === 0x0a) {
          return i;
        }
      }
      return -1;
    })();

    if (lineEnd === -1) {
      console.log(`${TAG} decodeChunked: no \\r\\n found at offset=${offset}, need more data`);
      return { body: concatUint8Arrays(...chunks), complete: false };
    }

    const sizeLine = uint8ArrayToAsciiString(raw.slice(offset, lineEnd)).split(';')[0].trim();
    const chunkSize = parseInt(sizeLine, 16);

    if (isNaN(chunkSize)) {
      console.warn(`${TAG} decodeChunked: invalid chunk size "${sizeLine}" at offset=${offset}`);
      return { body: concatUint8Arrays(...chunks), complete: false };
    }

    if (chunkSize === 0) {
      console.log(`${TAG} decodeChunked: terminal chunk found, total chunks=${chunkCount}`);
      return { body: concatUint8Arrays(...chunks), complete: true };
    }

    const dataStart = lineEnd + 2;
    const dataEnd = dataStart + chunkSize;

    if (dataEnd + 2 > raw.length) {
      console.log(`${TAG} decodeChunked: partial chunk at offset=${offset}`);
      return { body: concatUint8Arrays(...chunks), complete: false };
    }

    chunks.push(raw.slice(dataStart, dataEnd));
    chunkCount++;
    offset = dataEnd + 2;
  }

  return { body: concatUint8Arrays(...chunks), complete: false };
}

// ─── HTTP request parser ──────────────────────────────────────────────────────

interface ParsedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  body: Uint8Array;
  complete: boolean;
}

function findDoubleCRLF(arr: Uint8Array): number {
  for (let i = 0; i < arr.length - 3; i++) {
    if (arr[i] === 0x0d && arr[i + 1] === 0x0a && arr[i + 2] === 0x0d && arr[i + 3] === 0x0a) {
      return i;
    }
  }
  return -1;
}

function parseHTTP(raw: Uint8Array): ParsedRequest | null {
  const sep = findDoubleCRLF(raw);
  if (sep === -1) {
    console.log(`${TAG} parseHTTP: no header terminator yet, buffering...`);
    return null;
  }

  const headerSection = uint8ArrayToAsciiString(raw.slice(0, sep));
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
  const te = (headers['transfer-encoding'] ?? '').toLowerCase();
  const cl = headers['content-length'];

  console.log(`${TAG} parseHTTP: ${method} ${path} | transfer-encoding="${te}" content-length=${cl ?? 'none'} rawBody=${rawBody.length}b`);

  if (te.includes('chunked')) {
    const { body, complete } = decodeChunked(rawBody);
    console.log(`${TAG} parseHTTP: chunked decode → body=${body.length}b complete=${complete}`);
    return { method, path, query, headers, body, complete };
  }

  const contentLength = parseInt(cl ?? '0', 10);
  const complete = isNaN(contentLength) || rawBody.length >= contentLength;
  console.log(`${TAG} parseHTTP: content-length=${contentLength} rawBody=${rawBody.length} complete=${complete}`);
  return { method, path, query, headers, body: rawBody, complete };
}

// ─── JSON parsing helper with error handling ──────────────────────────────────

function parseLibgit2Result<T>(jsonString: string): T {
  if (jsonString.startsWith('Error:')) {
    throw new Error(jsonString);
  }
  return JSON.parse(jsonString) as T;
}

// ─── Git route handlers ───────────────────────────────────────────────────────

// GET /info/refs?service=git-upload-pack
async function handleUploadPackInfo(dir: string): Promise<Uint8Array> {
  console.log(`${TAG} handleUploadPackInfo: building ref advertisement`);

  // Open the repo first
  const openResult = Libgit2.open(dir);
  if (openResult.startsWith('Error:')) {
    throw new Error(openResult);
  }

  // Resolve what HEAD actually points to for the symref capability
  let symrefCap = '';
  try {
    const currentBranch = parseLibgit2Result<string>(Libgit2.branchCurrent());
    if (currentBranch) {
      const fullRef = currentBranch.startsWith('refs/') ? currentBranch : `refs/heads/${currentBranch}`;
      symrefCap = ` symref=HEAD:${fullRef}`;
      console.log(`${TAG} handleUploadPackInfo: adding ${symrefCap}`);
    }
  } catch (e) {
    console.warn(`${TAG} handleUploadPackInfo: failed to get current branch for symref`, e);
  }

  const caps = `side-band-64k ofs-delta no-progress agent=gitlane/1.0${symrefCap}`;

  // List refs using libgit2
  let refs: Array<{ oid: string; name: string }> = [];
  try {
    const refsResult = Libgit2.listRefs();
    refs = parseLibgit2Result<Array<{ oid: string; name: string }>>(refsResult);
  } catch (e) {
    console.warn(`${TAG} handleUploadPackInfo: failed to list refs`, e);
  }

  if (refs.length === 0) {
    console.warn(`${TAG} handleUploadPackInfo: no refs — repo is empty`);
    const body = concatUint8Arrays(
      pktLine('# service=git-upload-pack\n'),
      FLUSH,
      pktLine(`${'0'.repeat(40)} capabilities\0${caps}\n`),
      FLUSH,
    );
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-advertisement' }, body);
  }

  // Build ref advertisement
  const lines = refs.map((r, i) =>
    pktLine(i === 0 ? `${r.oid} ${r.name}\0${caps}\n` : `${r.oid} ${r.name}\n`),
  );
  const body = concatUint8Arrays(pktLine('# service=git-upload-pack\n'), FLUSH, ...lines, FLUSH);
  console.log(`${TAG} handleUploadPackInfo: advertised ${refs.length} refs, response=${body.length}b`);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-advertisement' }, body);
}

async function handleUploadPack(
  dir: string,
  body: Uint8Array,
): Promise<Uint8Array> {
  // Open the repo first
  const openResult = Libgit2.open(dir);
  if (openResult.startsWith('Error:')) {
    throw new Error(openResult);
  }

  // Parse want and have lines from pkt-line stream
  const wantSet = new Set<string>();
  const haveSet = new Set<string>();
  let i = 0;

  while (i + 4 <= body.length) {
    const lenHex = uint8ArrayToAsciiString(body.slice(i, i + 4));
    if (lenHex === '0000') { i += 4; break; }
    const len = parseInt(lenHex, 16);
    if (isNaN(len) || len < 4) { i += 4; continue; }
    const line = uint8ArrayToAsciiString(body.slice(i + 4, i + len)).trim().split('\0')[0];
    i += len;

    if (line.startsWith('want ')) {
      const oid = line.slice(5, 45);
      wantSet.add(oid);
      console.log(`${TAG} handleUploadPack: want ${oid}`);
    } else if (line.startsWith('have ')) {
      const oid = line.slice(5, 45);
      haveSet.add(oid);
      console.log(`${TAG} handleUploadPack: have ${oid}`);
    } else if (line === 'done') {
      console.log(`${TAG} handleUploadPack: client sent done`);
      break;
    }
  }

  const wants = Array.from(wantSet);
  if (!wants.length) {
    console.warn(`${TAG} handleUploadPack: no wants received`);
    return httpResponse(400, 'Bad Request', {}, asciiStringToUint8Array('no wants'));
  }

  const haves = Array.from(haveSet);

  // Use libgit2 packObjects which handles the object walking internally
  let packfile: Uint8Array;
  try {
    const result = Libgit2.packObjects(wants, haves);
    // packObjects returns base64 string, decode to Uint8Array
    const base64Pack = parseLibgit2Result<string>(result);
    packfile = base64ToUint8Array(base64Pack);
    console.log(`${TAG} handleUploadPack: packObjects returned packfile=${packfile.length}b`);
  } catch (e: any) {
    console.error(`${TAG} handleUploadPack: packObjects failed: ${e?.message}`);
    throw e;
  }

  // Handle empty pack (client already has everything)
  if (packfile.length === 0) {
    console.log(`${TAG} handleUploadPack: nothing to send - client up to date`);
    const parts = [pktLine('NAK\n'), FLUSH];
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-result' }, concatUint8Arrays(...parts));
  }

  // Wrap in side-band-64k pkt-lines (sideband 0x01 = pack data)
  const CHUNK = 65519;
  const parts: Uint8Array[] = [pktLine('NAK\n')];
  let chunkCount = 0;
  for (let o = 0; o < packfile.length; o += CHUNK) {
    const slice = packfile.slice(o, o + CHUNK);
    const sidebandChunk = concatUint8Arrays(new Uint8Array([0x01]), slice);
    parts.push(pktLine(sidebandChunk));
    chunkCount++;
  }
  parts.push(FLUSH);

  const response = concatUint8Arrays(...parts);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-result' }, response);
}

// GET /info/refs?service=git-receive-pack
async function handleReceivePackInfo(dir: string): Promise<Uint8Array> {
  console.log(`${TAG} handleReceivePackInfo: building ref advertisement`);

  // Open the repo first
  const openResult = Libgit2.open(dir);
  if (openResult.startsWith('Error:')) {
    throw new Error(openResult);
  }

  const caps = 'delete-refs report-status agent=gitlane/1.0';

  // List refs using libgit2
  let refs: Array<{ oid: string; name: string }> = [];
  try {
    const refsResult = Libgit2.listRefs();
    refs = parseLibgit2Result<Array<{ oid: string; name: string }>>(refsResult);
  } catch (e) {
    console.warn(`${TAG} handleReceivePackInfo: failed to list refs`, e);
  }

  let lines: Uint8Array[];
  if (refs.length === 0) {
    console.log(`${TAG} handleReceivePackInfo: empty repo — advertising zero-id capabilities`);
    lines = [pktLine(`${'0'.repeat(40)} capabilities\0${caps}\n`)];
  } else {
    lines = refs.map((r, i) =>
      pktLine(i === 0 ? `${r.oid} ${r.name}\0${caps}\n` : `${r.oid} ${r.name}\n`),
    );
  }

  const body = concatUint8Arrays(pktLine('# service=git-receive-pack\n'), FLUSH, ...lines, FLUSH);
  console.log(`${TAG} handleReceivePackInfo: advertised ${refs.length} refs, response=${body.length}b`);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-advertisement' }, body);
}

async function handleReceivePack(
  dir: string,
  body: Uint8Array,
): Promise<Uint8Array> {
  // Open the repo first
  const openResult = Libgit2.open(dir);
  if (openResult.startsWith('Error:')) {
    throw new Error(openResult);
  }

  const updates: Array<{ oldSha: string; newSha: string; ref: string }> = [];
  let offset = 0;

  while (offset + 4 <= body.length) {
    const lenHex = uint8ArrayToAsciiString(body.slice(offset, offset + 4));
    console.log(`${TAG} handleReceivePack: pkt-line lenHex="${lenHex}" at offset=${offset}`);

    if (lenHex === '0000') {
      console.log(`${TAG} handleReceivePack: FLUSH packet at offset=${offset}`);
      offset += 4;
      break;
    }

    const len = parseInt(lenHex, 16);
    if (isNaN(len) || len < 4) {
      console.warn(`${TAG} handleReceivePack: invalid pkt-line len "${lenHex}", stopping command parse`);
      break;
    }

    const line = new TextDecoder().decode(body.slice(offset + 4, offset + len)).trim().split('\0')[0];
    console.log(`${TAG} handleReceivePack: command line="${line}"`);
    offset += len;

    const parts = line.split(' ');
    if (parts.length >= 3) {
      const [oldSha, newSha, ref] = parts;
      updates.push({ oldSha, newSha, ref });
      console.log(`${TAG} handleReceivePack: update ref=${ref} old=${oldSha.slice(0, 7)} new=${newSha.slice(0, 7)}`);
    }
  }

  if (updates.length === 0) {
    const result = [pktLine('unpack ok\n'), FLUSH];
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-result' }, concatUint8Arrays(...result));
  }

  // ── Step 2: Extract packfile ───────────────────────────────────────────────
  if (offset >= body.length) {
    const result = [pktLine('unpack ok\n'), ...updates.map(({ ref }) => pktLine(`ok ${ref}\n`)), FLUSH];
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-result' }, concatUint8Arrays(...result));
  }

  const packSlice = body.slice(offset);

  if (uint8ArrayToAsciiString(packSlice.slice(0, 4)) !== 'PACK') {
    console.error(`${TAG} handleReceivePack: bad pack magic — expected PACK got "${uint8ArrayToAsciiString(packSlice.slice(0, 4))}"`);
    throw new Error('Invalid packfile: bad magic bytes');
  }

  // ── Step 3: Index the packfile with libgit2 ─────────────────────────────────
  console.log(`${TAG} handleReceivePack: calling Libgit2.indexPack with ${packSlice.length}b`);

  let oids: string[];
  try {
    // Convert packfile to base64 for libgit2
    const packBase64 = btoa(uint8ArrayToAsciiString(packSlice));
    const result = Libgit2.indexPack(packBase64);
    oids = parseLibgit2Result<string[]>(result);
    console.log(`${TAG} handleReceivePack: indexPack succeeded — ${oids.length} object(s): ${oids.slice(0, 5).join(', ')}${oids.length > 5 ? '...' : ''}`);
  } catch (e: any) {
    console.error(`${TAG} handleReceivePack: indexPack failed: ${e?.message}`);
    throw new Error(`indexPack failed: ${e?.message}`);
  }

  // ── Step 4: Update refs ────────────────────────────────────────────────────
  const ZERO = '0'.repeat(40);

  for (const { oldSha, newSha, ref } of updates) {
    console.log(`${TAG} handleReceivePack: updating ref ${ref} → ${newSha.slice(0, 7)}`);
    try {
      if (newSha === ZERO) {
        // Delete ref using gitlib
        await gitlib.branchDelete({ dir, name: ref.replace('refs/heads/', '') }).catch(() => {});
        console.log(`${TAG} handleReceivePack: deleted ref ${ref}`);
      } else {
        // Update ref using libgit2
        const result = Libgit2.updateRef(ref, newSha);
        if (result.startsWith('Error:')) {
          throw new Error(result);
        }
        console.log(`${TAG} handleReceivePack: wrote ref ${ref} = ${newSha.slice(0, 7)}`);
      }
    } catch (e: any) {
      console.error(`${TAG} handleReceivePack: failed to update ref ${ref}: ${e?.message}`);
      throw new Error(`Failed to update ref ${ref}: ${e?.message}`);
    }
  }

  // ── Step 5: Checkout files to working directory ───────────────────────────
  console.log(`${TAG} handleReceivePack: checking out files to working directory...`);
  try {
    const branchRef = updates[0]?.ref;
    if (branchRef && branchRef.startsWith('refs/heads/')) {
      const branchName = branchRef.replace('refs/heads/', '');
      await gitlib.checkout({ dir, ref: branchName, force: true });
      console.log(`${TAG} handleReceivePack: ✓ Working directory updated for branch ${branchName}`);
    }
  } catch (e: any) {
    console.warn(`${TAG} handleReceivePack: checkout warning: ${e?.message}`);
  }

  const result = [
    pktLine('unpack ok\n'),
    ...updates.map(({ ref }) => pktLine(`ok ${ref}\n`)),
    FLUSH,
  ];
  return httpResponse(
    200, 'OK',
    { 'Content-Type': 'application/x-git-receive-pack-result' },
    concatUint8Arrays(...result),
  );
}

// ─── TCP server ───────────────────────────────────────────────────────────────

function startServer(opts: HostOptions, ip: string): Promise<{ stop: () => void, port: number }> {
  const { dir, name } = opts;

  return new Promise((resolve, reject) => {
    const buffers = new Map<object, Uint8Array>();

    const server = TcpSocket.createServer(async (socket) => {
      console.log(`${TAG} new connection from ${(socket as any).remoteAddress ?? 'unknown'}`);

      socket.on('data', async (chunk: Uint8Array | string) => {
        const prev = buffers.get(socket) ?? new Uint8Array(0);
        const incoming = typeof chunk === 'string' ? asciiStringToUint8Array(chunk) : new Uint8Array(chunk);
        const data = concatUint8Arrays(prev, incoming);
        buffers.set(socket, data);

        console.log(`${TAG} data received: ${incoming.length}b (total buffered: ${data.length}b)`);

        const req = parseHTTP(data);
        if (!req) {
          console.log(`${TAG} HTTP headers incomplete, buffering...`);
          return;
        }
        if (!req.complete) {
          console.log(`${TAG} HTTP body incomplete, buffering... (body=${req.body.length}b)`);
          return;
        }

        buffers.delete(socket);

        // Strip leading /<name> or /<name>.git from path
        const endpoint = req.path.replace(new RegExp(`^\/` + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + `(\\.git)?`), '');
        console.log(`${TAG} ${req.method} ${req.path} → endpoint="${endpoint}" body=${req.body.length}b`);

        let res: Uint8Array;
        try {
          if (req.method === 'GET' && endpoint === '/info/refs' && req.query['service'] === 'git-upload-pack') {
            console.log(`${TAG} routing → handleUploadPackInfo`);
            res = await handleUploadPackInfo(dir);
          } else if (req.method === 'POST' && endpoint === '/git-upload-pack') {
            console.log(`${TAG} routing → handleUploadPack`);
            res = await handleUploadPack(dir, req.body);
          } else if (req.method === 'GET' && endpoint === '/info/refs' && req.query['service'] === 'git-receive-pack') {
            console.log(`${TAG} routing → handleReceivePackInfo`);
            res = await handleReceivePackInfo(dir);
          } else if (req.method === 'POST' && endpoint === '/git-receive-pack') {
            console.log(`${TAG} routing → handleReceivePack`);
            res = await handleReceivePack(dir, req.body);
          } else {
            console.warn(`${TAG} unknown endpoint: ${req.method} ${endpoint}`);
            res = httpResponse(404, 'Not Found', {}, asciiStringToUint8Array(`Unknown endpoint: ${endpoint}`));
          }
        } catch (e: any) {
          console.error(`${TAG} handler error:`, e);
          res = httpResponse(500, 'Internal Server Error', {}, asciiStringToUint8Array(e?.message ?? 'error'));
        }

        console.log(`${TAG} sending response: ${res.length}b`);
        socket.end(Buffer.from(res));
        console.log(`${TAG} response queued for sending, socket will close gracefully`);
      });

      socket.on('error', (e) => {
        console.error(`${TAG} socket error:`, e);
        buffers.delete(socket);
      });

      socket.on('close', () => {
        console.log(`${TAG} socket closed`);
        buffers.delete(socket);
      });
    });

    server.on('error', (e) => {
      console.error(`${TAG} server error:`, e);
      reject(e);
    });

    server.listen({ port: 0, host: '0.0.0.0' }, () => {
      const address = server.address() as any;
      const actualPort = address?.port || 7878;
      console.log(`${TAG} listening on ${ip}:${actualPort}`);
      resolve({
        port: actualPort,
        stop: () => {
          console.log(`${TAG} stopping server on port ${actualPort}`);
          server.close();
        }
      });
    });
  });
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function startHosting(opts: HostOptions): Promise<HostResult> {
  console.log(`${TAG} startHosting: name="${opts.name}" dir="${opts.dir}"`);
  const { ip, hotspotNote } = await getLocalIP();
  console.log(`${TAG} startHosting: detected IP=${ip}`);
  const { stop, port } = await startServer(opts, ip);
  const url = `http://${ip}:${port}/${opts.name}.git`;
  console.log(`${TAG} startHosting: server running at ${url}`);
  console.log(`${TAG} startHosting: repo path=${opts.dir}`);
  return { url, qrValue: url, stop, hotspotNote };
}

let activeServer: {
  name: string;
  url: string;
  stop: () => void;
  dir: string;
} | null = null;

export async function startPersistentHosting(opts: HostOptions): Promise<HostResult> {

  // Stop existing server if hosting a different repo
  if (activeServer && activeServer.name !== opts.name) {
    console.log(`${TAG} [PERSISTENT HOST] Stopping previous server: ${activeServer.name}`);
    activeServer.stop();
    activeServer = null;
  }

  // If already hosting this repo, return existing URL
  if (activeServer && activeServer.name === opts.name) {
    console.log(`${TAG} [PERSISTENT HOST] Already hosting, returning existing URL: ${activeServer.url}`);
    return {
      url: activeServer.url,
      qrValue: activeServer.url,
      stop: () => stopHosting(opts.name),
      hotspotNote: null
    };
  }

  // Start new server
  const result = await startHosting(opts);

  // Store active server info
  activeServer = {
    name: opts.name,
    url: result.url,
    stop: result.stop,
    dir: opts.dir,
  };

  return {
    ...result,
    stop: () => stopHosting(opts.name)
  };
}

/**
 * Stop hosting a specific repo, or all hosting if no name provided.
 */
export function stopHosting(name?: string): void {
  console.log(`${TAG} [PERSISTENT HOST] Stop requested for: ${name || 'all'}`);

  if (activeServer) {
    if (!name || activeServer.name === name) {
      activeServer.stop();
      activeServer = null;
    }
  }
}

export function getActiveHosting(): { name: string; url: string } | null {
  return activeServer ? { name: activeServer.name, url: activeServer.url } : null;
}

export function getHostedRepo(name: string): { dir: string } | null {
  if (activeServer && activeServer.name === name) {
    return { dir: activeServer.dir };
  }
  return null;
}

// ============================================================================
// Server Stats and Connected Users Tracking
// ============================================================================

/**
 * Connected user information
 */
export interface ConnectedUser {
  id: string;
  address: string;
  connectedAt: Date;
  lastActivity: Date;
  currentOperation?: string;
}

/**
 * Server statistics
 */
export interface ServerStats {
  connectedUsers: number;
  totalConnections: number;
  totalPushes: number;
  totalPulls: number;
  startTime: Date;
  currentRepo?: string;
}

// Server state
let connectedUsers = new Map<string, ConnectedUser>();
let serverStats: ServerStats = {
  connectedUsers: 0,
  totalConnections: 0,
  totalPushes: 0,
  totalPulls: 0,
  startTime: new Date(),
};

/**
 * Track a new connection
 */
export function trackConnection(address: string): string {
  const userId = `${address}-${Date.now()}`;
  const user: ConnectedUser = {
    id: userId,
    address,
    connectedAt: new Date(),
    lastActivity: new Date(),
  };
  connectedUsers.set(userId, user);
  serverStats.connectedUsers = connectedUsers.size;
  serverStats.totalConnections++;
  console.log(`${TAG} Connection tracked: ${address}, total: ${serverStats.connectedUsers}`);
  return userId;
}

/**
 * Update user activity
 */
export function updateActivity(userId: string, operation?: string): void {
  const user = connectedUsers.get(userId);
  if (user) {
    user.lastActivity = new Date();
    if (operation) {
      user.currentOperation = operation;
    }
  }
}

/**
 * Remove a connection
 */
export function removeConnection(userId: string): void {
  connectedUsers.delete(userId);
  serverStats.connectedUsers = connectedUsers.size;
  console.log(`${TAG} Connection removed: ${userId}, remaining: ${serverStats.connectedUsers}`);
}

/**
 * Record a push operation
 */
export function recordPush(): void {
  serverStats.totalPushes++;
  console.log(`${TAG} Push recorded, total: ${serverStats.totalPushes}`);
}

/**
 * Record a pull operation
 */
export function recordPull(): void {
  serverStats.totalPulls++;
  console.log(`${TAG} Pull recorded, total: ${serverStats.totalPulls}`);
}

/**
 * Get current server stats
 */
export function getServerStats(): ServerStats {
  return { ...serverStats };
}

/**
 * Get all connected users
 */
export function getConnectedUsers(): ConnectedUser[] {
  return Array.from(connectedUsers.values());
}

/**
 * Check if a specific user is connected
 */
export function isUserConnected(userId: string): boolean {
  return connectedUsers.has(userId);
}

/**
 * Clear all connected users (cleanup)
 */
export function clearConnections(): void {
  connectedUsers.clear();
  serverStats.connectedUsers = 0;
  console.log(`${TAG} All connections cleared`);
}
