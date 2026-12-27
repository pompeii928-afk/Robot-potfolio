import JSZip from 'jszip';

export interface ParsedLdrPart {
  colorCode: number;
  x: number;
  y: number;
  z: number;
  matrix: [number, number, number, number, number, number, number, number, number];
  partId: string;
}

export interface StudioInspectResult {
  fileName: string;
  fileBase64: string;
  thumbnailBase64?: string;
  ldrText?: string;
  partCount: number;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return arrayBufferToBase64(bytes.buffer);
}

export function base64ToText(base64: string): string {
  const bytes = base64ToUint8Array(base64);
  return new TextDecoder('utf-8').decode(bytes);
}

export async function createThumbnailDataUrl(
  base64Png: string,
  maxDimension = 800,
  quality = 0.85,
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp'
): Promise<string> {
  const src = `data:image/png;base64,${base64Png}`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        if (mimeType === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        const result = canvas.toDataURL(mimeType, quality);
        resolve(result && result.length > 20 ? result : src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

/**
 * Inspects a BrickLink Studio 2.0 (.io) archive or plain .ldr/.mpd file.
 * Extracts embedded thumbnail.png, model.ldr/model2.ldr text, and part count.
 */
export async function inspectStudioFile(file: File): Promise<StudioInspectResult> {
  const buffer = await file.arrayBuffer();
  const fileBase64 = arrayBufferToBase64(buffer);
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.ldr') || lowerName.endsWith('.mpd')) {
    const text = new TextDecoder('utf-8').decode(buffer);
    const parts = parseLdrParts(text);
    return {
      fileName: file.name,
      fileBase64,
      ldrText: text,
      partCount: parts.length,
    };
  }

  let thumbnailBase64: string | undefined;
  let ldrText: string | undefined;
  let partCount = 0;

  try {
    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.keys(zip.files);

    // Find thumbnail image (Studio 2.0 stores thumbnail.png at root)
    const thumbKey = entries.find((k) => {
      const lower = k.toLowerCase();
      return lower === 'thumbnail.png' || lower.endsWith('/thumbnail.png') || lower.includes('thumb');
    });
    if (thumbKey && thumbKey.toLowerCase().endsWith('.png')) {
      try {
        const thumbBuf = await zip.files[thumbKey].async('arraybuffer');
        thumbnailBase64 = arrayBufferToBase64(thumbBuf);
      } catch {
        // Encrypted entry handled by fallback below
      }
    }

    // Find LDraw geometry file (standard model.ldr FIRST because model2.ldr/modelv2.ldr use proprietary Studio tokens)
    const ldrKey =
      entries.find((k) => k.toLowerCase() === 'model.ldr') ||
      entries.find((k) => k.toLowerCase() === 'model2.ldr') ||
      entries.find((k) => k.toLowerCase() === 'modelv2.ldr') ||
      entries.find((k) => k.toLowerCase().endsWith('.ldr') || k.toLowerCase().endsWith('.mpd'));

    if (ldrKey) {
      try {
        ldrText = await zip.files[ldrKey].async('string');
        partCount = parseLdrParts(ldrText).length;
      } catch {
        // Encrypted entry handled by fallback below
      }
    }
  } catch {
    // Password-protected or non-standard .io file — handled by ZipCrypto fallback below
  }

  if (!ldrText || !thumbnailBase64) {
    try {
      const { extractStudioZipEntries, extractStudioLdrTextsWithPassword } = await import('./zipCrypto');
      if (!ldrText) {
        const decryptedLdrs = await extractStudioLdrTextsWithPassword(buffer, 'soho0909');
        if (decryptedLdrs.length > 0) {
          ldrText = decryptedLdrs[0].text;
          partCount = parseLdrParts(ldrText).length;
        }
      }
      if (!thumbnailBase64) {
        const thumbs = await extractStudioZipEntries(buffer, 'soho0909', (n) => {
          const l = n.toLowerCase();
          return (l === 'thumbnail.png' || l.endsWith('/thumbnail.png') || l.includes('thumb')) && l.endsWith('.png');
        });
        if (thumbs.length > 0) {
          const tb = thumbs[0].bytes;
          thumbnailBase64 = arrayBufferToBase64(tb.buffer.slice(tb.byteOffset, tb.byteOffset + tb.byteLength) as ArrayBuffer);
        }
      }
    } catch {
      // Non-standard .io archive — still allow upload & download
    }
  }

  return {
    fileName: file.name,
    fileBase64,
    thumbnailBase64,
    ldrText,
    partCount,
  };
}

/**
 * Parses LDraw type-1 subfile reference lines:
 * 1 <color> <x> <y> <z> <a> <b> <c> <d> <e> <f> <g> <h> <i> <part.dat>
 */
export function parseLdrParts(ldrText: string): ParsedLdrPart[] {
  const parts: ParsedLdrPart[] = [];
  const lines = ldrText.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('1 ')) continue;
    const tokens = line.split(/\s+/);
    if (tokens.length < 15) continue;

    const colorCode = Number(tokens[1]);
    const x = Number(tokens[2]);
    const y = Number(tokens[3]);
    const z = Number(tokens[4]);
    const matrix: [number, number, number, number, number, number, number, number, number] = [
      Number(tokens[5]),
      Number(tokens[6]),
      Number(tokens[7]),
      Number(tokens[8]),
      Number(tokens[9]),
      Number(tokens[10]),
      Number(tokens[11]),
      Number(tokens[12]),
      Number(tokens[13]),
    ];

    if ([x, y, z, ...matrix].some((n) => Number.isNaN(n))) continue;
    const partId = tokens.slice(14).join(' ');

    parts.push({
      colorCode: Number.isNaN(colorCode) ? 16 : colorCode,
      x,
      y,
      z,
      matrix,
      partId,
    });
  }

  return parts;
}
