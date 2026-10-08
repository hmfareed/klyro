'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  Eye,
  Shield,
  Layers,
  ChevronDown,
  X,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import { Logo } from '../../Logo';
import { useCanvasEngine, type CanvasObject, type CanvasConnection } from './useCanvasEngine';
import { CanvasObjectRenderer } from './CanvasObjectRenderer';
import { CanvasConnectors } from './CanvasConnectors';
import {
  convertItemToCanvasObject,
  convertApiConnectionToCanvas,
} from './CanvasRoadmapAdapter';
import {
  exportCanvasAsPng,
  exportCanvasAsJpeg,
  exportCanvasAsSvg,
  exportCanvasAsPdf,
} from './CanvasExportEngine';

interface SharedRoadmapViewerProps {
  roadmap: any;
  initialItems: any[];
  initialConnections: any[];
}

export function SharedRoadmapViewer({
  roadmap,
  initialItems,
  initialConnections,
}: SharedRoadmapViewerProps) {
  // Convert items and connections to canvas objects
  const [canvasObjects] = useState<CanvasObject[]>(() => {
    const map = new Map<string, any>();
    for (const item of initialItems ?? []) {
      const k = item.id || item._id;
      if (k && !map.has(String(k))) map.set(String(k), item);
    }
    return Array.from(map.values()).map((item, index) =>
      convertItemToCanvasObject(item, index)
    );
  });

  const [canvasConnections] = useState<CanvasConnection[]>(() => {
    const map = new Map<string, any>();
    for (const conn of initialConnections ?? []) {
      const k = conn.id || conn._id;
      if (k && !map.has(String(k))) map.set(String(k), conn);
    }
    return Array.from(map.values()).map(convertApiConnectionToCanvas);
  });

  const engine = useCanvasEngine(canvasObjects, canvasConnections);
  const { objects, connections, viewport } = engine.state;

  const [isPresentation, setIsPresentation] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Auto-fit to viewport on initial load
  useEffect(() => {
    const el = containerRef.current;
    if (el && objects.length > 0) {
      setTimeout(() => {
        engine.zoomToFit(el.clientWidth, el.clientHeight);
      }, 100);
    }
  }, [objects.length]);

  // Keyboard navigation & Presentation shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        if (!e.metaKey && !e.ctrlKey && !(e.target instanceof HTMLInputElement)) {
          togglePresentation();
        }
      }
      if (e.key === 'Escape') {
        if (selectedTask) {
          setSelectedTask(null);
        } else if (isPresentation) {
          setIsPresentation(false);
        }
      }
      if (e.key === '0') {
        const el = containerRef.current;
        if (el) engine.zoomToFit(el.clientWidth, el.clientHeight);
      }
      if (e.key === '=' || e.key === '+') {
        engine.zoomIn();
      }
      if (e.key === '-') {
        engine.zoomOut();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPresentation, selectedTask]);

  const togglePresentation = () => {
    if (!isPresentation) {
      setIsPresentation(true);
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      setIsPresentation(false);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0 || e.button === 1) {
      isPanning.current = true;
      panStart.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      engine.setViewport({
        x: viewport.x + dx,
        y: viewport.y + dy,
        zoom: viewport.zoom,
      });
      panStart.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseUp = () => {
    isPanning.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      // Zoom
      const factor = e.deltaY < 0 ? 1.05 : 0.95;
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? e.clientX - rect.left : 400;
      const cy = rect ? e.clientY - rect.top : 300;
      engine.zoomTo(viewport.zoom * factor, cx, cy);
    } else {
      // Pan
      engine.setViewport({
        x: viewport.x - e.deltaX,
        y: viewport.y - e.deltaY,
        zoom: viewport.zoom,
      });
    }
  };

  const handleOpenTask = (taskId: string) => {
    const foundObj = objects.find(
      (o) => o.linkedTaskId === taskId || (o.liveData as any)?.taskId === taskId || o.id === taskId
    );
    if (foundObj) {
      setSelectedTask(foundObj);
    }
  };

  // Export handlers
  const handleExportPNG = async () => {
    setExporting(true);
    try {
      await exportCanvasAsPng(objects, connections, {
        title: roadmap.name || 'Roadmap',
        scale: 2,
      });
      showToast('PNG download started');
    } catch {
      showToast('Failed to export PNG');
    } finally {
      setExporting(false);
      setExportOpen(false);
    }
  };

  const handleExportJPEG = async () => {
    try {
      setExporting(true);
      await exportCanvasAsJpeg(objects, connections, {
        title: roadmap.name || 'Roadmap',
        scale: 2,
      });
      showToast('JPEG download started');
    } catch {
      showToast('Failed to export JPEG');
    } finally {
      setExporting(false);
      setExportOpen(false);
    }
  };

  const handleExportSVG = () => {
    try {
      exportCanvasAsSvg(objects, connections, {
        title: roadmap.name || 'Roadmap',
      });
      showToast('SVG download started');
    } catch {
      showToast('Failed to export SVG');
    } finally {
      setExportOpen(false);
    }
  };

  const handleExportPDF = () => {
    try {
      exportCanvasAsPdf(objects, connections, {
        title: roadmap.name || 'Roadmap',
      });
      showToast('Print / PDF preview opened');
    } catch (err: any) {
      showToast(err?.message || 'Failed to open PDF preview');
    } finally {
      setExportOpen(false);
    }
  };

  const handleExportJSON = () => {
    const data = {
      roadmap: { id: roadmap.id || roadmap._id, name: roadmap.name },
      exportedAt: new Date().toISOString(),
      objects,
      connections,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(roadmap.name || 'roadmap').toLowerCase().replace(/\s+/g, '-')}-shared.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON exported');
    setExportOpen(false);
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-slate-100 overflow-hidden font-sans select-none">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] bg-zinc-900 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-2xl animate-fade-in flex items-center gap-2">
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header Bar (hidden in Presentation Mode) */}
      {!isPresentation && (
        <header className="h-14 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between px-5 shrink-0 z-30 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="shrink-0 flex items-center gap-2 hover:opacity-85 transition">
              <Logo size="xs" />
            </Link>
            <div className="w-px h-5 bg-slate-200 dark:bg-zinc-800 shrink-0" />
            <h1 className="text-sm font-bold truncate max-w-sm text-slate-900 dark:text-white">
              {roadmap.name || 'Shared Roadmap'}
            </h1>
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900">
              <Eye className="w-3 h-3" />
              <span>Public View</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Presentation Mode Button */}
            <button
              type="button"
              onClick={togglePresentation}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-semibold transition shadow-sm"
              title="Enter Presentation Mode (F)"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Presentation Mode</span>
            </button>

            {/* Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                disabled={exporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-semibold transition shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {exportOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-48 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-xl py-1.5 z-50 text-xs font-medium"
                  onMouseLeave={() => setExportOpen(false)}
                >
                  <button
                    onClick={handleExportPNG}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between"
                  >
                    <span>Download PNG</span>
                    <span className="text-[10px] text-slate-400 uppercase">2x Retina</span>
                  </button>
                  <button
                    onClick={handleExportJPEG}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between"
                  >
                    <span>Download JPEG</span>
                    <span className="text-[10px] text-slate-400 uppercase">High Res</span>
                  </button>
                  <button
                    onClick={handleExportSVG}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between"
                  >
                    <span>Download SVG</span>
                    <span className="text-[10px] text-slate-400 uppercase">Vector</span>
                  </button>
                  <button
                    onClick={handleExportPDF}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between"
                  >
                    <span>Print / Save PDF</span>
                    <span className="text-[10px] text-slate-400 uppercase">Document</span>
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />
                  <button
                    onClick={handleExportJSON}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-600 dark:text-slate-400"
                  >
                    Export JSON Data
                  </button>
                </div>
              )}
            </div>

            <div className="w-px h-5 bg-slate-200 dark:bg-zinc-800 mx-1" />

            <Link
              href="/auth/register"
              className="px-3.5 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold transition shadow-sm"
            >
              Try Klyro Free
            </Link>
          </div>
        </header>
      )}

      {/* Main Interactive Canvas Container */}
      <main
        ref={containerRef}
        className="flex-1 relative overflow-hidden bg-slate-50 dark:bg-[#0b0f19] cursor-grab active:cursor-grabbing outline-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        {objects.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center p-8 bg-white/90 dark:bg-zinc-900/90 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-sm max-w-sm">
              <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Empty Roadmap</h3>
              <p className="text-xs text-slate-400 mt-1">There are currently no items placed on this roadmap canvas.</p>
            </div>
          </div>
        ) : (
          <div
            className="absolute origin-top-left will-change-transform"
            style={{
              width: 5000,
              height: 5000,
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
              backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          >
            {/* Containers and frames */}
            {objects
              .filter((o) => o.type === 'frame' || o.type === 'section')
              .map((obj) => (
                <CanvasObjectRenderer
                  key={obj.id}
                  obj={obj}
                  isSelected={false}
                  zoom={viewport.zoom}
                  onMouseDown={() => {}}
                  onDoubleClick={() => {}}
                  onContextMenu={() => {}}
                  onOpenTask={handleOpenTask}
                />
              ))}

            {/* Connections layer */}
            <CanvasConnectors
              connections={connections}
              objects={objects}
              selectedIds={[]}
              zoom={viewport.zoom}
            />

            {/* Canvas standard objects & tasks */}
            {objects
              .filter((o) => o.type !== 'frame' && o.type !== 'section')
              .map((obj) => (
                <CanvasObjectRenderer
                  key={obj.id}
                  obj={obj}
                  isSelected={false}
                  zoom={viewport.zoom}
                  onMouseDown={() => {}}
                  onDoubleClick={() => handleOpenTask(obj.linkedTaskId || obj.id)}
                  onContextMenu={() => {}}
                  onOpenTask={handleOpenTask}
                />
              ))}
          </div>
        )}

        {/* Floating Zoom Controls Bar */}
        <div className="absolute bottom-5 left-5 z-20 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-lg p-1.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => engine.zoomOut()}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition"
            title="Zoom Out (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 w-12 text-center select-none font-mono">
            {Math.round(viewport.zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => engine.zoomIn()}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition"
            title="Zoom In (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-slate-200 dark:bg-zinc-800 mx-1" />
          <button
            type="button"
            onClick={() => {
              const el = containerRef.current;
              if (el) engine.zoomToFit(el.clientWidth, el.clientHeight);
            }}
            className="px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition"
            title="Zoom to Fit (0)"
          >
            Fit View
          </button>
        </div>

        {/* Presentation Floating Overlay Dock (visible in presentation mode) */}
        {isPresentation && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 bg-zinc-900/90 text-white backdrop-blur-xl border border-zinc-700/60 rounded-2xl shadow-2xl px-5 py-2.5 flex items-center gap-4 animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold truncate max-w-[200px]">{roadmap.name}</span>
            </div>
            <div className="w-px h-4 bg-zinc-700" />
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => engine.zoomOut()}
                className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-300 hover:text-white transition"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  const el = containerRef.current;
                  if (el) engine.zoomToFit(el.clientWidth, el.clientHeight);
                }}
                className="px-2 py-1 text-xs font-mono font-bold hover:bg-zinc-800 rounded-lg text-zinc-300 hover:text-white transition"
                title="Reset View"
              >
                {Math.round(viewport.zoom * 100)}%
              </button>
              <button
                onClick={() => engine.zoomIn()}
                className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-300 hover:text-white transition"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-px h-4 bg-zinc-700" />
            <button
              onClick={togglePresentation}
              className="flex items-center gap-1.5 px-3 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-xs font-semibold transition"
              title="Exit Presentation Mode (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit (Esc)</span>
            </button>
          </div>
        )}
      </main>

      {/* Task Preview Modal for Public Viewers */}
      {selectedTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in"
          onClick={() => setSelectedTask(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-5 overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedTask(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Task header */}
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-bold font-mono text-indigo-600 dark:text-indigo-400">
                {(selectedTask.liveData as any)?.key || 'TASK'}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300 capitalize">
                {(selectedTask.liveData as any)?.status || 'planned'}
              </span>
              {(selectedTask.liveData as any)?.isBlocked && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-300 flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" />
                  Blocked
                </span>
              )}
            </div>

            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              {selectedTask.text || 'Untitled Task'}
            </h3>

            {/* Details Grid */}
            <div className="space-y-2.5 text-xs border-t border-slate-100 dark:border-zinc-800 pt-3">
              {(selectedTask.liveData as any)?.assignee && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Assignee</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {(selectedTask.liveData as any)?.assignee}
                  </span>
                </div>
              )}
              {(selectedTask.liveData as any)?.priority && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Priority</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">
                    {(selectedTask.liveData as any)?.priority}
                  </span>
                </div>
              )}
              {((selectedTask.liveData as any)?.dueDate || (selectedTask.liveData as any)?.end) && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Target Date</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {new Date(
                      (selectedTask.liveData as any)?.dueDate || (selectedTask.liveData as any)?.end
                    ).toLocaleDateString()}
                  </span>
                </div>
              )}
              {typeof (selectedTask.liveData as any)?.progress === 'number' && (
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-slate-500">
                    <span>Progress</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {Math.round((selectedTask.liveData as any).progress)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, (selectedTask.liveData as any).progress))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 dark:border-zinc-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Powered by Klyro footer */}
      {!isPresentation && (
        <footer className="h-8 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between px-5 text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
          <span>Viewing read-only live snapshot</span>
          <span className="inline-flex items-center gap-1">
            <span>Powered by</span>
            <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">Klyro</strong>
          </span>
        </footer>
      )}
    </div>
  );
}
