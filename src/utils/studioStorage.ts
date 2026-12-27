import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errorHandling';
import { ProjectStudioFile } from '../types';
import {
  base64ToText,
  base64ToUint8Array,
  createThumbnailDataUrl,
  inspectStudioFile,
  textToBase64,
} from './studioHelper';

const STUDIO_COLLECTION = 'studio_files';
const CHUNKS_SUBCOLLECTION = 'chunks';
// 450,000 ASCII chars (~450 KB) per Firestore document stays safely below the 1 MiB limit
const CHUNK_SIZE = 450_000;
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

function splitIntoChunks(str: string, size = CHUNK_SIZE): string[] {
  if (!str) return [];
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks;
}

export function isFirestoreStudioFile(file: ProjectStudioFile): boolean {
  return file.storage === 'firestore' || file.fileUrl.startsWith('firestore://');
}

export function getStudioDocId(file: ProjectStudioFile): string {
  if (file.fileUrl.startsWith('firestore://')) {
    return file.fileUrl.replace('firestore://', '');
  }
  return file.id;
}

/**
 * Parses and uploads a BrickLink Studio 2.0 (.io / .ldr / .mpd) file directly to Firestore
 * using chunked subcollection documents so uploads work on static hosts (Vercel, shared URLs)
 * without needing a separate Express backend endpoint.
 */
export async function uploadStudioFileToFirestore(
  file: File,
  onProgress?: (percent: number) => void
): Promise<ProjectStudioFile> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('파일 크기가 너무 큽니다. 최대 20MB까지 업로드할 수 있습니다.');
  }

  onProgress?.(5);
  const inspected = await inspectStudioFile(file);
  onProgress?.(20);

  const randomHex = Math.random().toString(36).slice(2, 8);
  const docId = `studio_${Date.now()}_${randomHex}`;

  // Build compact card thumbnail + crisp modal preview
  let cardThumbnailUrl: string | undefined;
  let previewDataUrl: string | undefined;
  if (inspected.thumbnailBase64) {
    cardThumbnailUrl = await createThumbnailDataUrl(inspected.thumbnailBase64, 300, 0.8, 'image/webp');
    previewDataUrl = await createThumbnailDataUrl(inspected.thumbnailBase64, 1024, 0.86, 'image/webp');
    // Fallback if compressed preview somehow exceeds safe doc limit (~700 KB)
    if (previewDataUrl.length > 700_000) {
      previewDataUrl = await createThumbnailDataUrl(inspected.thumbnailBase64, 720, 0.72, 'image/jpeg');
    }
    if (cardThumbnailUrl.length > 80_000) {
      cardThumbnailUrl = await createThumbnailDataUrl(inspected.thumbnailBase64, 220, 0.65, 'image/jpeg');
    }
  }
  onProgress?.(35);

  const fileChunks = splitIntoChunks(inspected.fileBase64);
  const ldrBase64 = inspected.ldrText ? textToBase64(inspected.ldrText) : '';
  const ldrChunks = ldrBase64 ? splitIntoChunks(ldrBase64) : [];

  const totalSteps = Math.max(1, fileChunks.length + ldrChunks.length + 1);
  let completed = 0;

  const metaRef = doc(db, STUDIO_COLLECTION, docId);
  const uploadedAt = new Date().toISOString();

  try {
    // Write chunk documents first so metadata appears only once complete
    for (let i = 0; i < fileChunks.length; i++) {
      const chunkRef = doc(db, STUDIO_COLLECTION, docId, CHUNKS_SUBCOLLECTION, `f_${i}`);
      await setDoc(chunkRef, {
        kind: 'file',
        index: i,
        data: fileChunks[i],
      });
      completed += 1;
      onProgress?.(35 + Math.round((completed / totalSteps) * 60));
    }

    for (let i = 0; i < ldrChunks.length; i++) {
      const chunkRef = doc(db, STUDIO_COLLECTION, docId, CHUNKS_SUBCOLLECTION, `l_${i}`);
      await setDoc(chunkRef, {
        kind: 'ldr',
        index: i,
        data: ldrChunks[i],
      });
      completed += 1;
      onProgress?.(35 + Math.round((completed / totalSteps) * 60));
    }

    const metaPayload: Record<string, unknown> = {
      id: docId,
      name: inspected.fileName,
      size: file.size,
      partCount: inspected.partCount,
      fileChunkCount: fileChunks.length,
      ldrChunkCount: ldrChunks.length,
      uploadedAt,
    };
    if (previewDataUrl) {
      metaPayload.previewDataUrl = previewDataUrl;
    }

    await setDoc(metaRef, metaPayload);
    onProgress?.(100);

    return {
      id: docId,
      name: inspected.fileName,
      size: file.size,
      partCount: inspected.partCount,
      storage: 'firestore',
      fileUrl: `firestore://${docId}`,
      ...(cardThumbnailUrl ? { thumbnailUrl: cardThumbnailUrl } : {}),
      ...(ldrChunks.length > 0 ? { ldrUrl: `firestore://${docId}` } : {}),
      uploadedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${STUDIO_COLLECTION}/${docId}`);
    throw err;
  }
}

/**
 * Fetches the high-resolution preview image data URL for a Firestore-stored Studio 2.0 file.
 */
export async function fetchStudioPreview(file: ProjectStudioFile): Promise<string | null> {
  if (!isFirestoreStudioFile(file)) {
    return file.thumbnailUrl || null;
  }
  const docId = getStudioDocId(file);
  try {
    const snap = await getDoc(doc(db, STUDIO_COLLECTION, docId));
    if (!snap.exists()) return file.thumbnailUrl || null;
    const data = snap.data();
    return (data?.previewDataUrl as string) || file.thumbnailUrl || null;
  } catch (err) {
    console.warn('[StudioStorage] Preview fetch failed:', err);
    return file.thumbnailUrl || null;
  }
}

/**
 * Fetches and reassembles extracted LDraw (.ldr / .mpd) text for the Three.js 3D layout viewer.
 */
export async function fetchStudioLdrText(file: ProjectStudioFile): Promise<string> {
  if (!isFirestoreStudioFile(file)) {
    if (!file.ldrUrl) return '';
    const res = await fetch(file.ldrUrl);
    return res.ok ? await res.text() : '';
  }

  const docId = getStudioDocId(file);
  try {
    const metaSnap = await getDoc(doc(db, STUDIO_COLLECTION, docId));
    if (!metaSnap.exists()) return '';
    const ldrChunkCount = Number(metaSnap.data()?.ldrChunkCount || 0);
    if (ldrChunkCount <= 0) return '';

    const parts: string[] = [];
    for (let i = 0; i < ldrChunkCount; i++) {
      const chunkSnap = await getDoc(
        doc(db, STUDIO_COLLECTION, docId, CHUNKS_SUBCOLLECTION, `l_${i}`)
      );
      if (chunkSnap.exists()) {
        parts.push(String(chunkSnap.data()?.data || ''));
      }
    }
    const base64 = parts.join('');
    return base64 ? base64ToText(base64) : '';
  } catch (err) {
    console.error('[StudioStorage] Failed to fetch LDR text:', err);
    return '';
  }
}

/**
 * Extracts all candidate .ldr/.mpd texts (prioritizing standard model.ldr) directly from
 * the original .io zip archive stored in Firestore chunks. Used as an automatic fallback
 * for previously uploaded files whose cached LDR came from proprietary model2.ldr/modelv2.ldr.
 */
export async function fetchStudioCandidateLdrTexts(
  file: ProjectStudioFile
): Promise<Array<{ entryName: string; text: string }>> {
  const results: Array<{ entryName: string; text: string }> = [];
  if (!file.name.toLowerCase().endsWith('.io')) return results;

  try {
    let buffer: ArrayBuffer | null = null;
    if (!isFirestoreStudioFile(file)) {
      const res = await fetch(file.fileUrl);
      if (res.ok) buffer = await res.arrayBuffer();
    } else {
      const docId = getStudioDocId(file);
      const metaSnap = await getDoc(doc(db, STUDIO_COLLECTION, docId));
      if (!metaSnap.exists()) return results;
      const fileChunkCount = Number(metaSnap.data()?.fileChunkCount || 0);
      if (fileChunkCount <= 0) return results;

      const parts: string[] = [];
      for (let i = 0; i < fileChunkCount; i++) {
        const chunkSnap = await getDoc(
          doc(db, STUDIO_COLLECTION, docId, CHUNKS_SUBCOLLECTION, `f_${i}`)
        );
        if (chunkSnap.exists()) {
          parts.push(String(chunkSnap.data()?.data || ''));
        }
      }
      const bytes = base64ToUint8Array(parts.join(''));
      buffer = bytes.buffer as ArrayBuffer;
    }

    if (!buffer) return results;
    try {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(buffer);
      const ldrKeys = Object.keys(zip.files)
        .filter((k) => {
          const lower = k.toLowerCase();
          return !zip.files[k].dir && (lower.endsWith('.ldr') || lower.endsWith('.mpd'));
        })
        .sort((a, b) => {
          const score = (n: string) => {
            const l = n.toLowerCase();
            if (l === 'model.ldr') return 0;
            if (l === 'model2.ldr') return 1;
            if (l === 'modelv2.ldr') return 2;
            return 3;
          };
          return score(a) - score(b);
        });

      for (const key of ldrKeys) {
        try {
          const text = await zip.files[key].async('string');
          if (text && text.trim().length > 0) {
            results.push({ entryName: key, text });
          }
        } catch {
          // Entry may be ZipCrypto-encrypted; handled by fallback below
        }
      }
    } catch {
      // Encrypted or non-standard zip header; fall back to ZipCrypto decoder below
    }

    if (results.length === 0) {
      const { extractStudioLdrTextsWithPassword } = await import('./zipCrypto');
      const decrypted = await extractStudioLdrTextsWithPassword(buffer, 'soho0909');
      results.push(...decrypted);
    }
  } catch (err) {
    console.warn('[StudioStorage] Archive LDR extraction failed:', err);
  }
  return results;
}

/**
 * Downloads the original .io / .ldr / .mpd file cleanly in the browser.
 */
export async function downloadStudioFile(file: ProjectStudioFile): Promise<void> {
  if (!isFirestoreStudioFile(file)) {
    const a = document.createElement('a');
    a.href = file.fileUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const docId = getStudioDocId(file);
  const metaSnap = await getDoc(doc(db, STUDIO_COLLECTION, docId));
  if (!metaSnap.exists()) {
    throw new Error('파일을 찾을 수 없습니다.');
  }

  const fileChunkCount = Number(metaSnap.data()?.fileChunkCount || 0);
  if (fileChunkCount <= 0) {
    throw new Error('저장된 파일 데이터가 없습니다.');
  }

  const parts: string[] = [];
  for (let i = 0; i < fileChunkCount; i++) {
    const chunkSnap = await getDoc(
      doc(db, STUDIO_COLLECTION, docId, CHUNKS_SUBCOLLECTION, `f_${i}`)
    );
    if (chunkSnap.exists()) {
      parts.push(String(chunkSnap.data()?.data || ''));
    }
  }

  const bytes = base64ToUint8Array(parts.join(''));
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/octet-stream' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
}

/**
 * Deletes a Firestore-stored Studio 2.0 file and all of its chunk documents.
 */
export async function deleteStudioFileFromStorage(file: ProjectStudioFile): Promise<void> {
  if (!isFirestoreStudioFile(file)) {
    const token = localStorage.getItem('admin_token');
    const urls = [file.fileUrl, file.thumbnailUrl, file.ldrUrl].filter(
      (u): u is string => !!u && !u.startsWith('data:')
    );
    await Promise.all(
      urls.map((url) =>
        fetch(url, {
          method: 'DELETE',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }).catch(() => undefined)
      )
    );
    return;
  }

  const docId = getStudioDocId(file);
  try {
    const chunkSnaps = await getDocs(
      collection(db, STUDIO_COLLECTION, docId, CHUNKS_SUBCOLLECTION)
    );
    const batch = writeBatch(db);
    chunkSnaps.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, STUDIO_COLLECTION, docId));
    await batch.commit();
  } catch (err) {
    console.warn('[StudioStorage] Cleanup delete error:', err);
  }
}
