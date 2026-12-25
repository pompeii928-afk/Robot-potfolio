import React, { useState, useEffect } from 'react';
import { X, Save, Trash2, Layers, Plus, FlaskConical } from 'lucide-react';
import { ProjectItem, ProjectStudioFile } from '../../types';
import { ImageUploader } from '../ImageUploader';
import { CodeFileUploader } from '../CodeFileUploader';
import { StudioFileUploader } from '../StudioFileUploader';
import { StudioViewerModal } from '../StudioViewerModal';
import { ConfirmModal } from './ConfirmModal';

interface EditProjectModalProps {
  initialData?: ProjectItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: ProjectItem) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const getDefaultProject = (): ProjectItem => ({
  id: `proj-${Date.now()}`,
  projectId: `PROJECT_${Math.floor(Math.random() * 90 + 10)}`,
  title: '',
  summary: '',
  detailedDescription: '',
  image: '',
  tags: ['Robotics', 'Embedded', 'Control'],
  status: 'COMPLETED',
  projectType: 'standard',
  researchLogs: [],
  specs: {
    microcontroller: '',
    sensors: [],
    actuators: [],
    softwareStack: [],
    dimensions: '',
    weight: '',
    speed: '',
  },
  highlights: [],
  blueprintAnnotations: [],
  codeFiles: [],
  studioFiles: [],
});

export const EditProjectModal: React.FC<EditProjectModalProps> = ({
  initialData,
  isOpen,
  onClose,
  onSave,
  onDelete,
}) => {
  const isEditing = !!initialData?.id;

  const [formData, setFormData] = useState<ProjectItem>(initialData || getDefaultProject());
  const [tagInput, setTagInput] = useState('');
  const [highlightInput, setHighlightInput] = useState('');
  const [sensorInput, setSensorInput] = useState('');
  const [actuatorInput, setActuatorInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewStudioFile, setPreviewStudioFile] = useState<ProjectStudioFile | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData(initialData || getDefaultProject());
      setTagInput('');
      setHighlightInput('');
      setSensorInput('');
      setActuatorInput('');
      setErrorMessage(null);
      setShowConfirmDelete(false);
      setPreviewStudioFile(null);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const addTag = () => {
    if (!tagInput.trim()) return;
    setFormData({
      ...formData,
      tags: [...formData.tags, tagInput.trim()],
    });
    setTagInput('');
  };

  const removeTag = (idx: number) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter((_, i) => i !== idx),
    });
  };

  const addHighlight = () => {
    if (!highlightInput.trim()) return;
    setFormData({
      ...formData,
      highlights: [...(formData.highlights || []), highlightInput.trim()],
    });
    setHighlightInput('');
  };

  const removeHighlight = (idx: number) => {
    setFormData({
      ...formData,
      highlights: (formData.highlights || []).filter((_, i) => i !== idx),
    });
  };

  const addSensor = () => {
    if (!sensorInput.trim()) return;
    setFormData({
      ...formData,
      specs: {
        ...formData.specs,
        sensors: [...(formData.specs?.sensors || []), sensorInput.trim()],
      },
    });
    setSensorInput('');
  };

  const removeSensor = (idx: number) => {
    setFormData({
      ...formData,
      specs: {
        ...formData.specs,
        sensors: (formData.specs?.sensors || []).filter((_, i) => i !== idx),
      },
    });
  };

  const addActuator = () => {
    if (!actuatorInput.trim()) return;
    setFormData({
      ...formData,
      specs: {
        ...formData.specs,
        actuators: [...(formData.specs?.actuators || []), actuatorInput.trim()],
      },
    });
    setActuatorInput('');
  };

  const removeActuator = (idx: number) => {
    setFormData({
      ...formData,
      specs: {
        ...formData.specs,
        actuators: (formData.specs?.actuators || []).filter((_, i) => i !== idx),
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onSave(formData);
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMessage('저장 중 오류가 발생했습니다. 권한을 확인해주세요.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!initialData?.id || !onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(initialData.id);
      setShowConfirmDelete(false);
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMessage('삭제 중 오류가 발생했습니다. 권한을 확인해주세요.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xs"
      >
        <div
          className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-zinc-300 overflow-hidden text-zinc-900"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-6 py-4 bg-white border-b border-zinc-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-black" />
              <h3 className="font-sans text-base font-bold text-black">
                {isEditing ? '프로젝트 수정' : '새 프로젝트 추가'}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-600 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {errorMessage && (
            <div className="mx-6 mt-4 p-3 rounded-lg bg-zinc-100 border border-zinc-400 text-black text-xs font-mono">
              {errorMessage}
            </div>
          )}

          {/* Form Body */}
          <form
            onSubmit={handleSubmit}
            className="p-6 overflow-y-auto space-y-5 max-h-[calc(90vh-140px)]"
          >
            {/* Project Type */}
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
              <label className="block text-xs font-semibold text-black">
                프로젝트 형식
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, projectType: 'standard' })}
                  className={`p-3 rounded-lg border flex items-center gap-2.5 transition-colors text-left cursor-pointer ${
                    (formData.projectType || 'standard') === 'standard'
                      ? 'bg-black border-black text-white'
                      : 'bg-white border-zinc-300 text-zinc-700 hover:border-black'
                  }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <div>
                    <span className="font-bold block">일반 프로젝트</span>
                    <span
                      className={`text-[11px] ${
                        (formData.projectType || 'standard') === 'standard'
                          ? 'text-zinc-300'
                          : 'text-zinc-500'
                      }`}
                    >
                      시스템 제원 및 Studio 2.0 중심
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, projectType: 'research-log' })}
                  className={`p-3 rounded-lg border flex items-center gap-2.5 transition-colors text-left cursor-pointer ${
                    formData.projectType === 'research-log'
                      ? 'bg-black border-black text-white'
                      : 'bg-white border-zinc-300 text-zinc-700 hover:border-black'
                  }`}
                >
                  <FlaskConical className="w-4 h-4 shrink-0" />
                  <div>
                    <span className="font-bold block">연구 일지 형식</span>
                    <span
                      className={`text-[11px] ${
                        formData.projectType === 'research-log' ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      날짜별 실험 과정, 측정 수치 중심
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Title & Project ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-900 mb-1">
                  프로젝트 제목 *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="예: Autonomous RoboMission Bot"
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-black text-sm focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-900 mb-1">
                  프로젝트 ID *
                </label>
                <input
                  type="text"
                  required
                  value={formData.projectId}
                  onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                  placeholder="예: WRO_2026"
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-black text-sm focus:outline-none focus:border-black"
                />
              </div>
            </div>

            {/* Image Uploader */}
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                대표 이미지
              </label>
              <ImageUploader
                value={formData.image}
                onChange={(imgUrl) => setFormData({ ...formData, image: imgUrl })}
                label="대표 이미지 업로드 (JPG, PNG, WebP)"
              />
            </div>

            {/* Studio 2.0 File Uploader */}
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
              <StudioFileUploader
                files={formData.studioFiles || []}
                onChange={(studioFiles) => setFormData({ ...formData, studioFiles })}
                onPreview={(file) => setPreviewStudioFile(file)}
              />
            </div>

            {/* Code Files Uploader */}
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
              <CodeFileUploader
                files={formData.codeFiles || []}
                onChange={(newFiles) => setFormData({ ...formData, codeFiles: newFiles })}
              />
            </div>

            {/* Summary */}
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1">
                한 줄 요약 *
              </label>
              <input
                type="text"
                required
                value={formData.summary}
                onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                placeholder="프로젝트 핵심 요약을 입력하세요"
                className="w-full px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-black text-sm focus:outline-none focus:border-black"
              />
            </div>

            {/* Detailed Description */}
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1">
                상세 설명
              </label>
              <textarea
                rows={3}
                value={formData.detailedDescription}
                onChange={(e) =>
                  setFormData({ ...formData, detailedDescription: e.target.value })
                }
                placeholder="개발 과정, 하드웨어 구성 및 알고리즘 특징을 작성하세요."
                className="w-full px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-black text-sm focus:outline-none focus:border-black resize-none"
              />
            </div>

            {/* Tags */}
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1">
                기술 태그
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="예: PID Control, ROS2, OpenCV"
                  className="flex-1 px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-black text-xs focus:outline-none focus:border-black"
                />
                <button
                  type="button"
                  onClick={addTag}
                  className="px-3.5 py-2 rounded-lg bg-black text-white text-xs font-medium flex items-center gap-1 cursor-pointer hover:bg-zinc-800"
                >
                  <Plus className="w-3.5 h-3.5" /> 추가
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {formData.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-zinc-100 border border-zinc-300 text-zinc-900 font-mono"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(idx)}
                      className="text-zinc-500 hover:text-black cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Hardware Specs */}
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
              <div className="text-xs font-semibold text-black uppercase tracking-wider font-mono">
                하드웨어 제원
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">메인 제어기</label>
                  <input
                    type="text"
                    value={formData.specs?.microcontroller || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        specs: { ...formData.specs, microcontroller: e.target.value },
                      })
                    }
                    placeholder="예: STM32F407 / Raspberry Pi 4"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-black focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">크기 / 규격</label>
                  <input
                    type="text"
                    value={formData.specs?.dimensions || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        specs: { ...formData.specs, dimensions: e.target.value },
                      })
                    }
                    placeholder="예: 250 x 245 x 230 mm"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">무게</label>
                  <input
                    type="text"
                    value={formData.specs?.weight || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        specs: { ...formData.specs, weight: e.target.value },
                      })
                    }
                    placeholder="예: 1.45 kg"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-black focus:outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-600 mb-1">최대 속도</label>
                  <input
                    type="text"
                    value={formData.specs?.speed || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        specs: { ...formData.specs, speed: e.target.value },
                      })
                    }
                    placeholder="예: 1.2 m/s"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-black focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">장착 센서</label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={sensorInput}
                    onChange={(e) => setSensorInput(e.target.value)}
                    placeholder="예: Dual Color Sensor (Front)"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 text-xs text-black focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={addSensor}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs cursor-pointer"
                  >
                    추가
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(formData.specs?.sensors || []).map((s, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-zinc-300 text-[11px] text-zinc-800"
                    >
                      {s}
                      <button
                        type="button"
                        onClick={() => removeSensor(idx)}
                        className="text-zinc-500 hover:text-black cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-600 mb-1">구동기 / 모터</label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={actuatorInput}
                    onChange={(e) => setActuatorInput(e.target.value)}
                    placeholder="예: High-Torque Servo Motor x2"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 text-xs text-black focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={addActuator}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs cursor-pointer"
                  >
                    추가
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(formData.specs?.actuators || []).map((a, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-zinc-300 text-[11px] text-zinc-800"
                    >
                      {a}
                      <button
                        type="button"
                        onClick={() => removeActuator(idx)}
                        className="text-zinc-500 hover:text-black cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Highlights */}
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1">
                주요 핵심 성과
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={highlightInput}
                  onChange={(e) => setHighlightInput(e.target.value)}
                  placeholder="예: 0.05초 단위 실시간 센서 샘플링 피드백"
                  className="flex-1 px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-black text-xs focus:outline-none focus:border-black"
                />
                <button
                  type="button"
                  onClick={addHighlight}
                  className="px-3.5 py-2 rounded-lg bg-black text-white text-xs font-medium flex items-center gap-1 cursor-pointer hover:bg-zinc-800"
                >
                  <Plus className="w-3.5 h-3.5" /> 추가
                </button>
              </div>
              <ul className="space-y-1 text-xs text-zinc-800">
                {(formData.highlights || []).map((h, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between p-2 rounded bg-zinc-50 border border-zinc-200"
                  >
                    <span className="truncate mr-2">• {h}</span>
                    <button
                      type="button"
                      onClick={() => removeHighlight(idx)}
                      className="text-zinc-500 hover:text-black cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Submit Footer */}
            <div className="pt-4 flex items-center justify-between border-t border-zinc-200">
              {isEditing && onDelete ? (
                <button
                  type="button"
                  onClick={() => setShowConfirmDelete(true)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:text-white hover:bg-black border border-zinc-300 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 삭제
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:text-black bg-white border border-zinc-300 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-black hover:bg-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? '저장 중...' : '저장'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <StudioViewerModal
        file={previewStudioFile}
        onClose={() => setPreviewStudioFile(null)}
      />

      <ConfirmModal
        isOpen={showConfirmDelete}
        title="프로젝트 삭제"
        message="정말로 이 프로젝트를 삭제하시겠습니까?"
        itemName={formData.title ? `${formData.projectId} - ${formData.title}` : ''}
        confirmText={isDeleting ? '삭제 중...' : '삭제하기'}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowConfirmDelete(false)}
      />
    </>
  );
};
