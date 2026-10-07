'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Paperclip,
  UploadCloud,
  File,
  FileText,
  FileCode,
  FileArchive,
  Image as ImageIcon,
  Download,
  Trash2,
  ExternalLink,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';
import { FigmaEmbed } from '@/components/figma/FigmaEmbed';
import { AttachFigmaModal } from '@/components/figma/AttachFigmaModal';

export interface TaskAttachmentItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  key: string;
  url: string;
  uploadedBy?: string;
  createdAt?: string | Date;
}

interface TaskAttachmentsProps {
  taskId: string;
  initialAttachments?: TaskAttachmentItem[];
  onAttachmentCountChange?: (count: number) => void;
}

function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function getFileIcon(mime: string, name: string) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (mime?.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    return <ImageIcon className="w-4 h-4 text-blue-500" />;
  }
  if (mime?.includes('pdf') || ext === 'pdf') {
    return <FileText className="w-4 h-4 text-rose-500" />;
  }
  if (['zip', 'tar', 'gz', 'rar', '7z'].includes(ext)) {
    return <FileArchive className="w-4 h-4 text-amber-500" />;
  }
  if (['js', 'ts', 'tsx', 'jsx', 'json', 'html', 'css', 'py', 'sh', 'sql'].includes(ext)) {
    return <FileCode className="w-4 h-4 text-emerald-500" />;
  }
  return <File className="w-4 h-4 text-slate-400" />;
}

export function TaskAttachments({
  taskId,
  initialAttachments,
  onAttachmentCountChange,
}: TaskAttachmentsProps) {
  const [attachments, setAttachments] = useState<TaskAttachmentItem[]>(initialAttachments || []);
  const [figmaFiles, setFigmaFiles] = useState<any[]>([]);
  const [showFigmaModal, setShowFigmaModal] = useState(false);
  const [loading, setLoading] = useState(!initialAttachments);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchAttachments();
    fetchFigmaFiles();
  }, [taskId]);

  const fetchFigmaFiles = async () => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/figma`);
      if (res.ok) {
        const json = await res.json();
        setFigmaFiles(json.data || []);
      }
    } catch {
      // ignore
    }
  };

  const handleAttachFigma = async (url: string, name?: string) => {
    const res = await fetch(`/api/v1/tasks/${taskId}/figma`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, name }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || 'Failed to attach Figma design');
    }
    await fetchFigmaFiles();
  };

  const handleUnlinkFigma = async (fileId: string) => {
    setFigmaFiles((prev) => prev.filter((f) => f.id !== fileId));
    try {
      await fetch(`/api/v1/tasks/${taskId}/figma/${fileId}`, { method: 'DELETE' });
    } catch {
      fetchFigmaFiles();
    }
  };

  const fetchAttachments = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/tasks/${taskId}/attachments`);
      if (res.ok) {
        const json = await res.json();
        const list = json.data || [];
        setAttachments(list);
        onAttachmentCountChange?.(list.length);
      }
    } catch {
      // best-effort
    } finally {
      setLoading(false);
    }
  };

  const uploadFile = async (file: File) => {
    setErrorMsg(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'attachment');

      const res = await fetch(`/api/v1/tasks/${taskId}/attachments`, {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Upload failed');
      }

      setAttachments((prev) => {
        const next = [...prev, json.data];
        onAttachmentCountChange?.(next.length);
        return next;
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload attachment.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      uploadFile(files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      uploadFile(files[0]);
    }
  };

  const handleDelete = async (attachmentId: string) => {
    // Optimistic removal
    const prevList = [...attachments];
    const nextList = attachments.filter((a) => a.id !== attachmentId);
    setAttachments(nextList);
    onAttachmentCountChange?.(nextList.length);

    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/attachments/${attachmentId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setAttachments(prevList);
        onAttachmentCountChange?.(prevList.length);
      }
    } catch {
      setAttachments(prevList);
      onAttachmentCountChange?.(prevList.length);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header & Attach Action */}
      <div className="flex items-center justify-between">
        <h4 className="text-[12px] font-bold text-slate-800 flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5 text-primary" />
          <span>Attachments</span>
          <span className="text-slate-400 font-normal">({attachments.length})</span>
        </h4>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFigmaModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 rounded-lg transition dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
          >
            <svg className="w-3 h-3" viewBox="0 0 38 57" fill="currentColor">
              <path fill="#F24E1E" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"/>
              <path fill="#A259FF" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"/>
              <path fill="#0ACF83" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"/>
              <path fill="#FF7262" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"/>
              <path fill="#1ABCFE" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"/>
            </svg>
            <span>Attach Figma</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-primary hover:bg-blue-50 border border-blue-200/60 rounded-lg transition disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading…</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Add file</span>
              </>
            )}
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileChange}
          className="hidden"
          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
        />
      </div>

      {/* Error notification */}
      {errorMsg && (
        <div className="flex items-center gap-2 p-2.5 text-[12px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 hover:bg-rose-100 rounded text-rose-400 hover:text-rose-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Drag & Drop Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`relative border border-dashed rounded-xl p-3 text-center transition-all ${
          dragOver
            ? 'border-primary bg-primary-soft/60 scale-[1.01]'
            : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-1">
          <UploadCloud
            className={`w-5 h-5 transition ${dragOver ? 'text-primary' : 'text-slate-400'}`}
          />
          <p className="text-[12px] text-slate-500 font-medium">
            Drag &amp; drop files here, or{' '}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-primary font-semibold hover:underline"
            >
              browse
            </button>
          </p>
          <span className="text-[10px] text-slate-400">PNG, JPEG, WEBP, GIF, PDF (up to 25 MB)</span>
        </div>
      </div>

      {/* Attachment List / Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="h-12 bg-slate-100 animate-pulse rounded-xl" />
          <div className="h-12 bg-slate-100 animate-pulse rounded-xl" />
        </div>
      ) : attachments.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
          {attachments.map((att) => {
            const isImage =
              att.mimeType?.startsWith('image/') ||
              ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(
                (att.name.split('.').pop() || '').toLowerCase()
              );

            return (
              <div
                key={att.id}
                className="group relative flex items-center gap-2.5 p-2 bg-white border border-slate-200 rounded-xl hover:border-slate-300 hover:shadow-xs transition"
              >
                {/* Thumbnail / File Icon */}
                <div
                  onClick={() => isImage && setPreviewImage({ url: att.url, name: att.name })}
                  className={`w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center bg-slate-50 border border-slate-100 ${
                    isImage ? 'cursor-pointer hover:opacity-85' : ''
                  }`}
                  title={isImage ? 'Click to preview' : undefined}
                >
                  {isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                  ) : (
                    getFileIcon(att.mimeType, att.name)
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[12px] font-semibold text-slate-800 hover:text-primary truncate block transition"
                    title={att.name}
                  >
                    {att.name}
                  </a>
                  <span className="text-[10px] text-slate-400 font-medium block">
                    {formatBytes(att.size)}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a
                    href={att.url}
                    download={att.name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(att.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Delete attachment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Attached Figma Designs (§9) */}
      {figmaFiles.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <h5 className="text-[12px] font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-1.5">
              <span>Attached Figma Designs</span>
              <span className="text-slate-400 font-normal">({figmaFiles.length})</span>
            </h5>
          </div>
          <div className="space-y-3">
            {figmaFiles.map((f) => (
              <FigmaEmbed
                key={f.id}
                file={f}
                onUnlink={() => handleUnlinkFigma(f.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Attach Figma Modal */}
      <AttachFigmaModal
        isOpen={showFigmaModal}
        onClose={() => setShowFigmaModal(false)}
        onAttach={handleAttachFigma}
      />

      {/* Image Preview Modal (Lightbox) */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative bg-white rounded-2xl max-w-3xl max-h-[85vh] overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <span className="text-[12px] font-bold text-slate-800 truncate pr-4">
                {previewImage.name}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={previewImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                  title="Open full size"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-3 bg-slate-900 flex items-center justify-center overflow-auto max-h-[75vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[70vh] w-auto object-contain rounded-lg shadow-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
