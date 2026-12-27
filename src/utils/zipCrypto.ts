/**
 * Minimal pure-TypeScript PKWARE ZipCrypto reader using the browser's built-in
 * DecompressionStream('deflate-raw'). Used specifically to read password-protected
 * BrickLink Studio 2.0 (.io) archives (standard password: "soho0909") when JSZip
 * cannot decrypt encrypted entries.
 */

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC32_TABLE[i] = c >>> 0;
}

function crc32Byte(crc: number, byte: number): number {
  return (CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)) >>> 0;
}

class ZipCryptoState {
  private key0 = 0x12345678;
  private key1 = 0x23456789;
  private key2 = 0x34567890;

  constructor(password: string) {
    for (let i = 0; i < password.length; i++) {
      this.updateKeys(password.charCodeAt(i) & 0xff);
    }
  }

  private updateKeys(byte: number): void {
    this.key0 = crc32Byte(this.key0, byte);
    this.key1 = (Math.imul((this.key1 + (this.key0 & 0xff)) >>> 0, 134775813) + 1) >>> 0;
    this.key2 = crc32Byte(this.key2, this.key1 >>> 24);
  }

  private decryptByte(): number {
    const temp = (this.key2 | 2) & 0xffff;
    return (Math.imul(temp, temp ^ 1) >>> 8) & 0xff;
  }

  decryptInPlace(data: Uint8Array): Uint8Array {
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) {
      const c = data[i] ^ this.decryptByte();
      this.updateKeys(c);
      out[i] = c;
    }
    return out;
  }
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not supported in this browser');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  void writer.write(copy).then(() => writer.close());
  const res = new Response(ds.readable);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

export interface ZipEntryResult {
  name: string;
  bytes: Uint8Array;
}

/**
 * Finds the End of Central Directory (EOCD) record and extracts matching entries,
 * supporting both stored (method 0) and deflate (method 8) with optional PKWARE ZipCrypto.
 */
export async function extractStudioZipEntries(
  buffer: ArrayBuffer,
  password: string,
  filterFn: (entryName: string) => boolean
): Promise<ZipEntryResult[]> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');

  // Locate EOCD signature 0x06054b50 from end of archive
  const minEocd = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return [];

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const results: ZipEntryResult[] = [];
  let cursor = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > bytes.length) break;
    if (view.getUint32(cursor, true) !== 0x02014b50) break;

    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const modTime = view.getUint16(cursor + 12, true);
    const crc = view.getUint32(cursor + 16, true);
    const compSize = view.getUint32(cursor + 20, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
    cursor += 46 + nameLen + extraLen + commentLen;

    if (!name || name.endsWith('/') || !filterFn(name)) continue;
    if (localHeaderOffset + 30 > bytes.length) continue;
    if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compSize > bytes.length) continue;

    let payload = bytes.subarray(dataStart, dataStart + compSize);
    const isEncrypted = (flags & 0x01) !== 0;

    if (isEncrypted) {
      if (payload.length < 12) continue;
      const crypto = new ZipCryptoState(password);
      const decrypted = crypto.decryptInPlace(payload);
      const checkByte = (flags & 0x08) !== 0 ? (modTime >>> 8) & 0xff : (crc >>> 24) & 0xff;
      if (decrypted[11] !== checkByte) {
        // Password mismatch for this entry
        continue;
      }
      payload = decrypted.subarray(12);
    }

    try {
      if (method === 0) {
        results.push({ name, bytes: payload.slice() });
      } else if (method === 8) {
        const inflated = await inflateRaw(payload);
        results.push({ name, bytes: inflated });
      }
    } catch {
      // Skip unreadable entry and continue inspecting remaining archive entries
    }
  }

  return results;
}

export async function extractStudioLdrTextsWithPassword(
  buffer: ArrayBuffer,
  password = 'soho0909'
): Promise<Array<{ entryName: string; text: string }>> {
  const entries = await extractStudioZipEntries(buffer, password, (name) => {
    const lower = name.toLowerCase();
    return lower.endsWith('.ldr') || lower.endsWith('.mpd');
  });
  const decoder = new TextDecoder('utf-8');
  return entries
    .map((e) => ({ entryName: e.name, text: decoder.decode(e.bytes) }))
    .filter((e) => e.text.trim().length > 0)
    .sort((a, b) => {
      const score = (n: string) => {
        const l = n.toLowerCase();
        if (l === 'model.ldr') return 0;
        if (l === 'model2.ldr') return 1;
        if (l === 'modelv2.ldr') return 2;
        return 3;
      };
      return score(a.entryName) - score(b.entryName);
    });
}
