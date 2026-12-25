import React, { useRef, useState } from 'react';
import { Upload, Box, Trash2, Eye, Loader2 } from 'lucide-react';
import { ProjectStudioFile } from '../types';
import { formatFileSize } from '../utils/codeFileHelper';
import { useLanguage } from '../context/ThemeContext';
import {
  deleteStudioFileFromStorage,
  uploadStudioFileToFirestore,
} from '../utils/studioStorage';

interface StudioFileUploaderProps {
  files: ProjectStudioFile[];
  onChange: (files: ProjectStudioFile[]) => void;
  onPreview?: (file: ProjectStudioFile) => void;
}

export const StudioFileUploader: React.FC<StudioFileUploaderProps> = ({
  files,
  onChange,
  onPreview,
}) => {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (selectedList: FileList | null) => {
    if (!selectedList || selectedList.length === 0) return;
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      const uploaded: ProjectStudioFile[] = [];
      const list = Array.from(selectedList);

      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        const lower = file.name.toLowerCase();
        if (!lower.endsWith('.io') && !lower.endsWith('.ldr') && !lower.endsWith('.mpd')) {
          setError('.io, .ldr, .mpd 형식의 Studio 2.0 파일만 업로드할 수 있습니다.');
          continue;
        }

        const saved = await uploadStudioFileToFirestore(file, (pct) => {
          const overall = Math.round(((i + pct / 100) / list.length) * 100);
          setProgress(overall);
        });
        uploaded.push(saved);
      }

      if (uploaded.length > 0) {
        onChange([...files, ...uploaded]);
      }
    } catch (err: any) {
      console.error('[StudioFileUploader] Upload failed:', err);
      setError(err?.message || '파일 업로드 중 오류가 발생했습니다.');
    } finally {
      setIsUploading(false);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = async (file: ProjectStudioFile) => {
    onChange(files.filter((f) => f.id !== file.id));
    await deleteStudioFileFromStorage(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5 text-zinc-700" />
          <span>{t('studio.uploadTitle', 'Studio 2.0 파일 (.io / .ldr / .mpd)')}</span>
        </label>
        <span className="text-[11px] font-mono text-zinc-500">{files.length}</span>
      </div>

      <div
        onClick={() => !isUploading && inputRef.current?.click()}
        className={`border border-dashed rounded-lg p-4 text-center transition-colors ${
          isUploading
            ? 'border-zinc-400 bg-zinc-100 cursor-wait'
            : 'border-zinc-300 hover:border-black bg-zinc-50 hover:bg-zinc-100 cursor-pointer'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".io,.ldr,.mpd"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        {isUploading ? (
          <div className="space-y-2 py-1">
            <div className="flex items-center justify-center gap-2 text-xs text-black font-medium">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>업로드 중... {progress}%</span>
            </div>
            <div className="w-full max-w-xs mx-auto h-1 bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-black transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <Upload className="w-4 h-4 text-zinc-600 mx-auto" />
            <p className="text-xs font-medium text-zinc-900">
              {t('studio.uploadHint', '클릭하여 Studio 2.0 (.io) 파일 업로드')}
            </p>
            <p className="text-[11px] text-zinc-500 font-mono">.io / .ldr / .mpd (최대 20MB)</p>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-black bg-zinc-100 border border-zinc-400 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-zinc-200 bg-white"
            >
              <div className="flex items-center gap-3 min-w-0">
                {file.thumbnailUrl ? (
                  <img
                    src={file.thumbnailUrl}
                    alt={file.name}
                    className="w-10 h-10 rounded border border-zinc-200 object-contain bg-zinc-50 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded border border-zinc-200 bg-zinc-50 flex items-center justify-center shrink-0">
                    <Box className="w-4 h-4 text-zinc-600" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold text-black truncate">
                    {file.name}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    {file.partCount ? `${file.partCount} ${t('studio.parts', '개 부품')} · ` : ''}
                    {formatFileSize(file.size)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {onPreview && (
                  <button
                    type="button"
                    onClick={() => onPreview(file)}
                    className="p-1.5 rounded text-zinc-700 hover:text-black hover:bg-zinc-100 cursor-pointer"
                    title={t('studio.openViewer', '미리보기')}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(file)}
                  className="p-1.5 rounded text-zinc-500 hover:text-black hover:bg-zinc-100 cursor-pointer"
                  title="삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
