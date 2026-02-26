import TcpSocket from 'react-native-tcp-socket';
import { NetworkInfo } from 'react-native-network-info';

// ─── Public types ─────────────────────────────────────────────────────────────

export interface HostOptions {
  git: typeof import('isomorphic-git');
  fs: any;
  dir: string;
  name: string;
}

export interface HostResult {
  url: string;
  qrValue: string;
  stop: () => void;
}

// ─── Network ──────────────────────────────────────────────────────────────────

async function getLocalIP(): Promise<string> {
  const ip = await NetworkInfo.getIPV4Address();
  if (!ip) {
    throw new Error('No network. Connect to WiFi or enable Hotspot.');
  }
  return ip;
}

// ─── PKT-LINE helpers ─────────────────────────────────────────────────────────

function pktLine(data: string | Uint8Array): Buffer {
  const payload = typeof data === 'string' ? Buffer.from(data) : Buffer.from(data);
  const len = (payload.length + 4).toString(16).padStart(4, '0');
  return Buffer.concat([Buffer.from(len, 'ascii'), payload]);
}

const FLUSH = Buffer.from('0000', 'ascii');

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

function httpResponse(
  status: number,
  text: string,
  headers: Record<string, string>,
  body: Buffer,
): Buffer {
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
  return Buffer.concat([Buffer.from(head, 'ascii'), body]);
}

// ─── Chunked transfer-encoding decoder ───────────────────────────────────────

/**
 * git push uses Transfer-Encoding: chunked (not Content-Length).
 * Each chunk on the wire looks like:  <hex-size>\r\n<data>\r\n
 * The final chunk is:                 0\r\n\r\n
 */
function decodeChunked(raw: Buffer): { body: Buffer; complete: boolean } {
  console.log(`${TAG} decodeChunked: raw.length=${raw.length}`);
  const chunks: Buffer[] = [];
  let offset = 0;
  let chunkCount = 0;

  while (offset < raw.length) {
    const lineEnd = raw.indexOf('\r\n', offset);
    if (lineEnd === -1) {
      console.log(`${TAG} decodeChunked: no \\r\\n found at offset=${offset}, need more data`);
      return { body: Buffer.concat(chunks), complete: false };
    }

    const sizeLine = raw.slice(offset, lineEnd).toString('ascii').split(';')[0].trim();
    const chunkSize = parseInt(sizeLine, 16);

    if (isNaN(chunkSize)) {
      console.warn(`${TAG} decodeChunked: invalid chunk size "${sizeLine}" at offset=${offset}`);
      return { body: Buffer.concat(chunks), complete: false };
    }

    if (chunkSize === 0) {
      console.log(`${TAG} decodeChunked: terminal chunk found, total chunks=${chunkCount}, total bytes=${chunks.reduce((a, c) => a + c.length, 0)}`);
      return { body: Buffer.concat(chunks), complete: true };
    }

    const dataStart = lineEnd + 2;
    const dataEnd = dataStart + chunkSize;

    if (dataEnd + 2 > raw.length) {
      console.log(`${TAG} decodeChunked: partial chunk at offset=${offset}, chunkSize=${chunkSize}, have=${raw.length - dataStart} bytes`);
      return { body: Buffer.concat(chunks), complete: false };
    }

    chunks.push(raw.slice(dataStart, dataEnd));
    chunkCount++;
    offset = dataEnd + 2;
    console.log(`${TAG} decodeChunked: chunk[${chunkCount}] size=${chunkSize} offset now=${offset}`);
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
  if (sep === -1) {
    console.log(`${TAG} parseHTTP: no header terminator yet, buffering...`);
    return null;
  }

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

// ─── Ref listing ──────────────────────────────────────────────────────────────

async function listRefs(
  git: HostOptions['git'],
  fs: any,
  dir: string,
): Promise<Array<{ sha: string; ref: string }>> {
  console.log(`${TAG} listRefs: dir=${dir}`);
  const refs: Array<{ sha: string; ref: string }> = [];

  try {
    const sha = await git.resolveRef({ fs, dir, ref: 'HEAD' });
    refs.push({ sha, ref: 'HEAD' });
    console.log(`${TAG} listRefs: HEAD → ${sha}`);
  } catch (e) {
    console.log(`${TAG} listRefs: HEAD not resolvable (empty repo?) — ${e}`);
  }

  const branches = await git.listBranches({ fs, dir });
  console.log(`${TAG} listRefs: branches=${JSON.stringify(branches)}`);
  for (const b of branches) {
    const sha = await git.resolveRef({ fs, dir, ref: b }).catch(() => null);
    if (sha) refs.push({ sha, ref: `refs/heads/${b}` });
  }

  const tags = await git.listTags({ fs, dir });
  console.log(`${TAG} listRefs: tags=${JSON.stringify(tags)}`);
  for (const t of tags) {
    const sha = await git.resolveRef({ fs, dir, ref: t }).catch(() => null);
    if (sha) refs.push({ sha, ref: `refs/tags/${t}` });
  }

  console.log(`${TAG} listRefs: total=${refs.length}`);
  return refs;
}

// ─── Git route handlers ───────────────────────────────────────────────────────

// GET /info/refs?service=git-upload-pack
async function handleUploadPackInfo(
  git: HostOptions['git'],
  fs: any,
  dir: string,
): Promise<Buffer> {
  console.log(`${TAG} handleUploadPackInfo: building ref advertisement`);
  
  // Resolve what HEAD actually points to for the symref capability
  let symrefCap = '';
  try {
    // We try to read .git/HEAD to see the symbolic ref
    // isomorphic-git fs plugin might not have direct path resolution if it's lightning-fs,
    // but git.resolveRef doesn't give us the symref name easily.
    // However, if we just assume 'main' or parse it out:
    const currentBranch = await git.currentBranch({ fs, dir, fullname: true });
    if (currentBranch) {
      symrefCap = ` symref=HEAD:${currentBranch}`;
      console.log(`${TAG} handleUploadPackInfo: adding ${symrefCap}`);
    }
  } catch (e) {
    console.warn(`${TAG} handleUploadPackInfo: failed to get current branch for symref`, e);
  }

  const caps = `side-band-64k ofs-delta no-progress agent=gitlane/1.0${symrefCap}`;
  const refs = await listRefs(git, fs, dir);

  if (refs.length === 0) {
    console.warn(`${TAG} handleUploadPackInfo: no refs — repo is empty`);
    const body = Buffer.concat([
      pktLine('# service=git-upload-pack\n'),
      FLUSH,
      pktLine(`${'0'.repeat(40)} capabilities\0${caps}\n`),
      FLUSH,
    ]);
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-advertisement' }, body);
  }

  const lines = refs.map((r, i) =>
    pktLine(i === 0 ? `${r.sha} ${r.ref}\0${caps}\n` : `${r.sha} ${r.ref}\n`),
  );
  const body = Buffer.concat([pktLine('# service=git-upload-pack\n'), FLUSH, ...lines, FLUSH]);
  console.log(`${TAG} handleUploadPackInfo: advertised ${refs.length} refs, response=${body.length}b`);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-advertisement' }, body);
}

// Walk the full reachable object graph from the given tip OIDs.
// packObjects only packs exactly the OIDs you give it — it does NOT walk
// the graph itself — so we must collect commits + trees + blobs first.
async function collectAllObjects(
  git: HostOptions['git'],
  fs: any,
  dir: string,
  tips: string[],
): Promise<string[]> {
  console.log(`${TAG} collectAllObjects: walking from ${tips.length} tip(s): ${tips}`);
  const seen = new Set<string>();
  const queue = [...tips];

  while (queue.length > 0) {
    const oid = queue.shift()!;
    if (seen.has(oid)) continue;
    seen.add(oid);

    let type: string;
    try {
      const obj = await git.readObject({ fs, dir, oid, format: 'parsed' });
      type = obj.type;
      console.log(`${TAG} collectAllObjects: oid=${oid.slice(0,7)} type=${type}`);

      if (type === 'commit') {
        // obj.object is CommitObject: { tree: string, parent: string[], ... }
        const commit = obj.object as any;
        queue.push(commit.tree);
        for (const p of commit.parent ?? []) queue.push(p);
      } else if (type === 'tree') {
        // obj.object is TreeEntry[]: [{ oid, type, mode, path }, ...]
        const entries = obj.object as any[];
        for (const entry of entries) queue.push(entry.oid);
      } else if (type === 'tag') {
        // annotated tag — queue the tagged object
        const tag = obj.object as any;
        queue.push(tag.object);
      }
      // blobs: no children to queue
    } catch (e: any) {
      console.warn(`${TAG} collectAllObjects: failed to read oid=${oid.slice(0,7)}: ${e?.message}`);
    }
  }

  console.log(`${TAG} collectAllObjects: total objects collected=${seen.size}`);
  return Array.from(seen);
}

// Collect objects reachable from `tips`, excluding objects already in `excludeSet`.
// For commits, if a parent is in excludeSet, we don't walk further up that path.
// For trees, if the tree itself is in excludeSet, we skip its children.
async function collectObjectsExcluding(
  git: HostOptions['git'],
  fs: any,
  dir: string,
  tips: string[],
  excludeSet: Set<string>,
): Promise<string[]> {
  console.log(`${TAG} collectObjectsExcluding: walking from ${tips.length} tip(s), excluding ${excludeSet.size} objects`);
  const result = new Set<string>();
  const queue = [...tips];

  while (queue.length > 0) {
    const oid = queue.shift()!;
    
    // Skip if already in result or in exclude set
    if (result.has(oid)) continue;
    if (excludeSet.has(oid)) {
      console.log(`${TAG} collectObjectsExcluding: skipping ${oid.slice(0,7)} (in exclude set)`);
      continue;
    }
    
    result.add(oid);

    try {
      const obj = await git.readObject({ fs, dir, oid, format: 'parsed' });
      console.log(`${TAG} collectObjectsExcluding: oid=${oid.slice(0,7)} type=${obj.type}`);

      if (obj.type === 'commit') {
        const commit = obj.object as any;
        // Always walk the tree
        queue.push(commit.tree);
        // Walk parents only if not in excludeSet (common ancestor optimization)
        for (const p of commit.parent ?? []) {
          if (!excludeSet.has(p)) {
            queue.push(p);
          } else {
            console.log(`${TAG} collectObjectsExcluding: stopping at parent ${p.slice(0,7)} (in exclude set)`);
          }
        }
      } else if (obj.type === 'tree') {
        const entries = obj.object as any[];
        for (const entry of entries) {
          if (!excludeSet.has(entry.oid)) {
            queue.push(entry.oid);
          }
        }
      } else if (obj.type === 'tag') {
        const tag = obj.object as any;
        if (!excludeSet.has(tag.object)) {
          queue.push(tag.object);
        }
      }
    } catch (e: any) {
      console.warn(`${TAG} collectObjectsExcluding: failed to read oid=${oid.slice(0,7)}: ${e?.message}`);
    }
  }

  console.log(`${TAG} collectObjectsExcluding: total objects to send=${result.size}`);
  return Array.from(result);
}

async function handleUploadPack(
  git: HostOptions['git'],
  fs: any,
  dir: string,
  body: Buffer,
): Promise<Buffer> {

  // Parse want and have lines from pkt-line stream
  const wantSet = new Set<string>();
  const haveSet = new Set<string>();
  let i = 0;
  
  while (i + 4 <= body.length) {
    const lenHex = body.slice(i, i + 4).toString('ascii');
    if (lenHex === '0000') { i += 4; break; }
    const len = parseInt(lenHex, 16);
    if (isNaN(len) || len < 4) { i += 4; continue; }
    const line = body.slice(i + 4, i + len).toString().trim().split('\0')[0];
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
    } else {
      console.log(`${TAG} handleUploadPack: pkt-line "${line}"`);
    }
  }

  const wants = Array.from(wantSet);
  if (!wants.length) {
    console.warn(`${TAG} handleUploadPack: no wants received`);
    return httpResponse(400, 'Bad Request', {}, Buffer.from('no wants'));
  }

  // Determine objects to send
  let oidsToSend: string[];
  
  if (haveSet.size > 0) {
    // Incremental fetch: client has some objects already
    console.log(`${TAG} handleUploadPack: incremental fetch - client has ${haveSet.size} objects`);
    
    // Collect all objects reachable from client's have commits
    // These form the "exclude" set - objects we don't need to send
    const haveObjects = await collectAllObjects(git, fs, dir, Array.from(haveSet));
    const excludeSet = new Set(haveObjects);
    console.log(`${TAG} handleUploadPack: exclude set size=${excludeSet.size}`);
    
    // Collect objects reachable from wants, excluding what client has
    oidsToSend = await collectObjectsExcluding(git, fs, dir, wants, excludeSet);
  } else {
    // Full clone: client has nothing
    console.log(`${TAG} handleUploadPack: full clone - sending all objects`);
    oidsToSend = await collectAllObjects(git, fs, dir, wants);
  }
  
  console.log(`${TAG} handleUploadPack: building packfile for ${oidsToSend.length} objects`);

  // Handle empty pack (client already has everything)
  if (oidsToSend.length === 0) {
    console.log(`${TAG} handleUploadPack: nothing to send - client up to date`);
    const parts: Buffer[] = [pktLine('NAK\n'), FLUSH];
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-result' }, Buffer.concat(parts));
  }

  let packfile: Uint8Array;
  try {
    const result = await git.packObjects({ fs, dir, oids: oidsToSend });
    packfile = result.packfile!;
    console.log(`${TAG} handleUploadPack: packObjects returned packfile=${packfile.length}b`);
  } catch (e: any) {
    console.error(`${TAG} handleUploadPack: packObjects failed: ${e?.message}`);
    throw e;
  }

  // Wrap in side-band-64k pkt-lines (sideband 0x01 = pack data)
  const CHUNK = 65519;
  const parts: Buffer[] = [pktLine('NAK\n')];
  let chunkCount = 0;
  for (let o = 0; o < packfile.length; o += CHUNK) {
    const slice = packfile.slice(o, o + CHUNK);
    parts.push(pktLine(Buffer.concat([Buffer.from([0x01]), Buffer.from(slice)])));
    chunkCount++;
  }
  parts.push(FLUSH);

  const response = Buffer.concat(parts);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-upload-pack-result' }, response);
}

// GET /info/refs?service=git-receive-pack
async function handleReceivePackInfo(
  git: HostOptions['git'],
  fs: any,
  dir: string,
): Promise<Buffer> {
  console.log(`${TAG} handleReceivePackInfo: building ref advertisement`);
  const caps = 'delete-refs report-status agent=gitlane/1.0';
  const refs = await listRefs(git, fs, dir);

  let lines: Buffer[];
  if (refs.length === 0) {
    console.log(`${TAG} handleReceivePackInfo: empty repo — advertising zero-id capabilities`);
    lines = [pktLine(`${'0'.repeat(40)} capabilities\0${caps}\n`)];
  } else {
    lines = refs.map((r, i) =>
      pktLine(i === 0 ? `${r.sha} ${r.ref}\0${caps}\n` : `${r.sha} ${r.ref}\n`),
    );
  }

  const body = Buffer.concat([pktLine('# service=git-receive-pack\n'), FLUSH, ...lines, FLUSH]);
  console.log(`${TAG} handleReceivePackInfo: advertised ${refs.length} refs, response=${body.length}b`);
  return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-advertisement' }, body);
}

async function handleReceivePack(
  git: HostOptions['git'],
  fs: any,
  dir: string,
  body: Buffer,
): Promise<Buffer> {

  const updates: Array<{ oldSha: string; newSha: string; ref: string }> = [];
  let offset = 0;

  while (offset + 4 <= body.length) {
    const lenHex = body.slice(offset, offset + 4).toString('ascii');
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

    const line = body.slice(offset + 4, offset + len).toString('utf8').trim().split('\0')[0];
    console.log(`${TAG} handleReceivePack: command line="${line}"`);
    offset += len;

    const parts = line.split(' ');
    if (parts.length >= 3) {
      const [oldSha, newSha, ref] = parts;
      updates.push({ oldSha, newSha, ref });
      console.log(`${TAG} handleReceivePack: update ref=${ref} old=${oldSha.slice(0,7)} new=${newSha.slice(0,7)}`);
    }
  }


  if (updates.length === 0) {
    const result = [pktLine('unpack ok\n'), FLUSH];
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-result' }, Buffer.concat(result));
  }

  // ── Step 2: Extract packfile ───────────────────────────────────────────────
  if (offset >= body.length) {
    const result = [pktLine('unpack ok\n'), ...updates.map(({ ref }) => pktLine(`ok ${ref}\n`)), FLUSH];
    return httpResponse(200, 'OK', { 'Content-Type': 'application/x-git-receive-pack-result' }, Buffer.concat(result));
  }

  const packSlice = body.slice(offset);

  if (packSlice.slice(0, 4).toString('ascii') !== 'PACK') {
    console.error(`${TAG} handleReceivePack: bad pack magic — expected PACK got "${packSlice.slice(0, 4).toString('ascii')}"`);
    throw new Error('Invalid packfile: bad magic bytes');
  }

  // ── Step 3: Write packfile to .git/objects/pack/ ──────────────────────────
  const packName = `pack-incoming-${Date.now()}`;
  const packDir = `${dir}/.git/objects/pack`;
  const packFilePath = `${packDir}/${packName}.pack`;
  const packRelPath = `.git/objects/pack/${packName}.pack`;

  try {
    try {
      await fs.mkdir(packDir);
    } catch (e: any) {
      if (e?.code !== 'EEXIST') throw e;
    }
    console.log(`${TAG} handleReceivePack: pack dir ready`);

    // Create a proper Buffer copy that works with all fs implementations
    const packBytes = Buffer.alloc(packSlice.length);
    packSlice.copy(packBytes, 0, 0, packSlice.length);
    await fs.writeFile(packFilePath, packBytes);
    console.log(`${TAG} handleReceivePack: wrote ${packBytes.length}b to ${packFilePath}`);
  } catch (e: any) {
    console.error(`${TAG} handleReceivePack: failed to write packfile: ${e?.message}`);
    throw new Error(`Failed to write packfile: ${e?.message}`);
  }

  // ── Step 4: Index the packfile with isomorphic-git ────────────────────────
  // git.indexPack handles zlib inflation, delta resolution, SHA verification internally
  console.log(`${TAG} handleReceivePack: calling git.indexPack filepath="${packRelPath}"`);
  let oids: string[];
  try {
    const result = await git.indexPack({ fs, dir, filepath: packRelPath });
    oids = result.oids;
    console.log(`${TAG} handleReceivePack: indexPack succeeded — ${oids.length} object(s): ${oids.slice(0, 5).join(', ')}${oids.length > 5 ? '...' : ''}`);
  } catch (e: any) {
    console.error(`${TAG} handleReceivePack: indexPack failed: ${e?.message}`);
    // Cleanup failed pack
    try { await fs.unlink(packFilePath); } catch { }
    throw new Error(`indexPack failed: ${e?.message}`);
  }

  // ── Step 5: Update refs ────────────────────────────────────────────────────
  const ZERO = '0'.repeat(40);
  for (const { oldSha, newSha, ref } of updates) {
    console.log(`${TAG} handleReceivePack: updating ref ${ref} → ${newSha.slice(0, 7)}`);
    try {
      if (newSha === ZERO) {
        await git.deleteRef({ fs, dir, ref });
        console.log(`${TAG} handleReceivePack: deleted ref ${ref}`);
      } else {
        await git.writeRef({ fs, dir, ref, value: newSha, force: true });
        console.log(`${TAG} handleReceivePack: wrote ref ${ref} = ${newSha.slice(0, 7)}`);
      }
    } catch (e: any) {
      console.error(`${TAG} handleReceivePack: failed to update ref ${ref}: ${e?.message}`);
      throw new Error(`Failed to update ref ${ref}: ${e?.message}`);
    }
  }

  // ── Step 6: Checkout files to working directory ───────────────────────────
  console.log(`${TAG} handleReceivePack: checking out files to working directory...`);
  try {
    // Get the branch name from the first update (usually refs/heads/main)
    const branchRef = updates[0]?.ref; // e.g., "refs/heads/main"
    if (branchRef && branchRef.startsWith('refs/heads/')) {
      const branchName = branchRef.replace('refs/heads/', '');
      await git.checkout({ fs, dir, ref: branchName, force: true });
      console.log(`${TAG} handleReceivePack: ✓ Working directory updated for branch ${branchName}`);
    }
  } catch (e: any) {
    console.warn(`${TAG} handleReceivePack: checkout warning: ${e?.message}`);
    // Don't fail the push if checkout fails - the refs are already updated
  }

  const result = [
    pktLine('unpack ok\n'),
    ...updates.map(({ ref }) => pktLine(`ok ${ref}\n`)),
    FLUSH,
  ];
  return httpResponse(
    200, 'OK',
    { 'Content-Type': 'application/x-git-receive-pack-result' },
    Buffer.concat(result),
  );
}

// ─── TCP server ───────────────────────────────────────────────────────────────

function startServer(opts: HostOptions, ip: string): Promise<{ stop: () => void, port: number }> {
  const { git, fs, dir, name } = opts;

  return new Promise((resolve, reject) => {
    const buffers = new Map<object, Buffer>();

    const server = TcpSocket.createServer(async (socket) => {
      console.log(`${TAG} new connection from ${(socket as any).remoteAddress ?? 'unknown'}`);

      socket.on('data', async (chunk: Buffer | string) => {
        const prev = buffers.get(socket) ?? Buffer.alloc(0);
        const incoming = typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk);
        const data = Buffer.concat([prev, incoming]);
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
        const endpoint = req.path.replace(new RegExp(`^\\/` + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + `(\\.git)?`), '');
        console.log(`${TAG} ${req.method} ${req.path} → endpoint="${endpoint}" body=${req.body.length}b`);

        let res: Buffer;
        try {
          if (req.method === 'GET' && endpoint === '/info/refs' && req.query['service'] === 'git-upload-pack') {
            console.log(`${TAG} routing → handleUploadPackInfo`);
            res = await handleUploadPackInfo(git, fs, dir);
          } else if (req.method === 'POST' && endpoint === '/git-upload-pack') {
            console.log(`${TAG} routing → handleUploadPack`);
            res = await handleUploadPack(git, fs, dir, req.body);
          } else if (req.method === 'GET' && endpoint === '/info/refs' && req.query['service'] === 'git-receive-pack') {
            console.log(`${TAG} routing → handleReceivePackInfo`);
            res = await handleReceivePackInfo(git, fs, dir);
          } else if (req.method === 'POST' && endpoint === '/git-receive-pack') {
            console.log(`${TAG} routing → handleReceivePack`);
            res = await handleReceivePack(git, fs, dir, req.body);
          } else {
            console.warn(`${TAG} unknown endpoint: ${req.method} ${endpoint}`);
            res = httpResponse(404, 'Not Found', {}, Buffer.from(`Unknown endpoint: ${endpoint}`));
          }
        } catch (e: any) {
          console.error(`${TAG} handler error:`, e);
          res = httpResponse(500, 'Internal Server Error', {}, Buffer.from(e?.message ?? 'error'));
        }

        console.log(`${TAG} sending response: ${res.length}b`);
        socket.end(res, 'binary');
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
  git: HostOptions['git'];
  fs: any;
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
    git: opts.git,
    fs: opts.fs,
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

export function getHostedRepo(name: string): { fs: any; dir: string; git: any } | null {
  if (activeServer && activeServer.name === name) {
    return { fs: activeServer.fs, dir: activeServer.dir, git: activeServer.git };
  }
  return null;
}
