'use client';

import React, { useRef, useCallback, useEffect, useState } from 'react';
import {
  useCanvasEngine,
  CanvasObject,
  CanvasConnection,
  CanvasObjectType,
  ShapeKind,
  ToolType,
  AnchorPoint,
} from './useCanvasEngine';
import { CanvasToolPanel } from './CanvasToolPanel';
import { CanvasObjectRenderer } from './CanvasObjectRenderer';
import { CanvasConnectors } from './CanvasConnectors';
import CanvasPropertiesPanel from './CanvasPropertiesPanel';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  Magnet,
  Undo2,
  Redo2,
  Download,
  Share2,
  History,
  Plus,
  X,
  ChevronDown,
  Layers,
} from 'lucide-react';

export interface CanvasWorkspaceProps {
  roadmapId: string;
  roadmapName: string;
  initialObjects: CanvasObject[];
  initialConnections: CanvasConnection[];
  saveStatus: 'saved' | 'saving' | 'error';
  onSave: (objects: CanvasObject[], connections: CanvasConnection[]) => void;
  onExport: (format: 'png' | 'svg' | 'pdf' | 'json', objects?: CanvasObject[], connections?: CanvasConnection[]) => void;
  onShare: () => void;
  onVersionHistory: () => void;
  onAddObject?: (obj: CanvasObject) => void;
  onConvertToTask?: (objectId: string) => void;
  currentProject?: unknown;
  onClose?: () => void;
}

export function CanvasWorkspace({
  roadmapId: _roadmapId,
  roadmapName: initialRoadmapName,
  initialObjects,
  initialConnections,
  saveStatus,
  onSave,
  onExport,
  onShare,
  onVersionHistory,
  onConvertToTask,
  onClose,
}: CanvasWorkspaceProps) {
  const engine = useCanvasEngine(initialObjects, initialConnections);

  const { objects, connections, selectedIds, activeTool, viewport, grid, snapToGrid } = engine.state;
  const { canUndo, canRedo } = engine;

  const [roadmapName, setRoadmapName] = useState(initialRoadmapName);
  const [isEditingName, setIsEditingName] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showTools, setShowTools] = useState(true);
  const [selectedConnectionIds, setSelectedConnectionIds] = useState<string[]>([]);

  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const dragObjectStartPositions = useRef<Record<string, { x: number; y: number }>>({});

  const drawingShape = useRef(false);
  const drawStart = useRef({ x: 0, y: 0 });
  const penPoints = useRef<{ x: number; y: number }[]>([]);
  const spaceHeld = useRef(false);
  const prevTool = useRef<ToolType>('select');

  const resizeRef = useRef<{
    objectId: string;
    handleIndex: number;
    startX: number;
    startY: number;
    orig: { x: number; y: number; width: number; height: number };
  } | null>(null);

  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [drawEnd, setDrawEnd] = useState<{ x: number; y: number } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; objectId: string } | null>(null);
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [draftConnection, setDraftConnection] = useState<{
    fromObjectId: string;
    fromAnchor: AnchorPoint;
    toX: number;
    toY: number;
  } | null>(null);

  const screenToCanvas = useCallback(
    (e: MouseEvent | React.MouseEvent | React.WheelEvent) => {
      if (!canvasContainerRef.current) return { x: 0, y: 0 };
      const rect = canvasContainerRef.current.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left - viewport.x) / viewport.zoom,
        y: (e.clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  // Autosave effect
  useEffect(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      onSave(objects, connections);
    }, 1200);
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, [objects, connections, onSave]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === ' ') {
        if (!spaceHeld.current) {
          spaceHeld.current = true;
          prevTool.current = activeTool;
          engine.setActiveTool('pan');
        }
        e.preventDefault();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedIds.length > 0 || selectedConnectionIds.length > 0)) {
        if (selectedIds.length > 0) engine.deleteSelected();
        for (const cid of selectedConnectionIds) engine.deleteConnection(cid);
        setSelectedConnectionIds([]);
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        engine.undo();
      } else if ((e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) || (e.key === 'y' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        engine.redo();
      } else if (e.key === 'd' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        engine.duplicateSelected();
      } else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        engine.selectAll();
      } else if (e.key === 'Escape') {
        if (editingObjectId) {
          setEditingObjectId(null);
        } else if (contextMenu) {
          setContextMenu(null);
        } else if (draftConnection) {
          setDraftConnection(null);
        } else if (selectedIds.length > 0) {
          engine.clearSelection();
          setSelectedConnectionIds([]);
        } else {
          engine.setActiveTool('select');
        }
      } else if (e.key === 'g' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        engine.groupSelected();
      } else if (!e.ctrlKey && !e.metaKey) {
        switch (e.key.toLowerCase()) {
          case 'v': engine.setActiveTool('select'); break;
          case 'h': engine.setActiveTool('pan'); break;
          case 'z': engine.setActiveTool('zoom'); break;
          case 'p': engine.setActiveTool('pen'); break;
          case 'r': engine.setActiveTool('rectangle'); break;
          case 'c': engine.setActiveTool('circle'); break;
          case 't': engine.setActiveTool('text'); break;
          case 'l': engine.setActiveTool('connector'); break;
          case 'a': engine.setActiveTool('arrow'); break;
          case 'n': engine.setActiveTool('sticky-note'); break;
          case 'f': engine.setActiveTool('frame'); break;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        spaceHeld.current = false;
        engine.setActiveTool(prevTool.current);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, selectedIds, selectedConnectionIds, activeTool, editingObjectId, contextMenu, draftConnection]);

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    if (contextMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [contextMenu]);

  const getDefaultSizeAndStyle = (tool: ToolType) => {
    const base = { fill: '#ffffff', stroke: '#94a3b8', strokeWidth: 1.5, borderRadius: 8, textColor: '#1e293b', fontSize: 14, textAlign: 'center' as const };
    switch (tool) {
      case 'rectangle':
      case 'process': return { width: 200, height: 100, style: base };
      case 'rounded-rectangle': return { width: 200, height: 80, style: base };
      case 'circle': return { width: 100, height: 100, style: base };
      case 'ellipse': return { width: 160, height: 90, style: base };
      case 'triangle': return { width: 120, height: 120, style: base };
      case 'diamond':
      case 'decision': return { width: 140, height: 120, style: base };
      case 'data': return { width: 160, height: 100, style: base };
      case 'document': return { width: 160, height: 110, style: base };
      case 'database': return { width: 160, height: 110, style: base };
      case 'terminator': return { width: 180, height: 70, style: base };
      case 'hexagon': return { width: 120, height: 120, style: base };
      case 'star': return { width: 100, height: 100, style: base };
      case 'line': return { width: 160, height: 20, style: { ...base, fill: 'transparent' } };
      case 'arrow': return { width: 160, height: 20, style: { ...base, fill: 'transparent' } };
      case 'pen': return { width: 200, height: 120, style: { ...base, fill: 'transparent', stroke: '#1e293b', strokeWidth: 2 } };
      case 'text': return { width: 200, height: 40, style: { ...base, fill: 'transparent', stroke: 'transparent' } };
      case 'sticky-note': return { width: 180, height: 140, style: { fill: '#fef9c3', stroke: '#fde68a', strokeWidth: 1 } };
      case 'frame': return { width: 400, height: 300, style: { fill: 'transparent', stroke: '#cbd5e1', strokeWidth: 2 } };
      case 'section': return { width: 480, height: 320, style: { fill: 'transparent', stroke: '#a5b4fc', strokeWidth: 2 } };
      case 'image': return { width: 220, height: 150, style: { fill: '#f8fafc', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'link': return { width: 220, height: 56, style: { fill: '#eff6ff', stroke: '#bfdbfe', strokeWidth: 1 } };
      case 'file': return { width: 220, height: 60, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'task': return { width: 260, height: 110, style: { fill: '#6366f1', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'milestone': return { width: 180, height: 60, style: { fill: '#1e293b', stroke: '#475569', strokeWidth: 1 } };
      case 'goal': return { width: 220, height: 80, style: { fill: '#eef2ff', stroke: '#a5b4fc', strokeWidth: 1.5 } };
      case 'project': return { width: 240, height: 120, style: { fill: '#ffffff', stroke: '#e2e8f0', strokeWidth: 1 } };
      case 'date': return { width: 150, height: 60, style: { fill: '#0f172a', stroke: '#334155', strokeWidth: 1 } };
      case 'person': return { width: 120, height: 150, style: { fill: '#f8fafc', stroke: '#e2e8f0', strokeWidth: 1 } };
      default: return { width: 100, height: 100, style: base };
    }
  };

  const getObjectTypeFromTool = (tool: ToolType): CanvasObjectType => {
    switch (tool) {
      case 'rectangle':
      case 'rounded-rectangle':
      case 'circle':
      case 'ellipse':
      case 'triangle':
      case 'diamond':
      case 'hexagon':
      case 'star':
      case 'process':
      case 'decision':
      case 'data':
      case 'document':
      case 'database':
      case 'terminator': return 'shape';
      case 'pen': return 'pen';
      case 'line': return 'line';
      case 'arrow': return 'arrow';
      case 'image': return 'image';
      case 'link': return 'link';
      case 'file': return 'file';
      case 'section': return 'section';
      case 'text': return 'text';
      case 'sticky-note': return 'sticky-note';
      case 'frame': return 'frame';
      case 'task':
      case 'milestone':
      case 'goal':
      case 'project':
      case 'date':
      case 'person': return tool;
      default: return 'shape';
    }
  };

  const findObjectAt = (x: number, y: number): CanvasObject | undefined => {
    return [...objects].reverse().find((obj) => !obj.hidden && x >= obj.x && x <= obj.x + obj.width && y >= obj.y && y <= obj.y + obj.height);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) return;
    const target = e.target as HTMLElement;
    // Resize handle?
    const resizeHandle = target.closest('[data-resize-handle]') as HTMLElement | null;
    if (resizeHandle && selectedIds.length === 1) {
      const objectId = selectedIds[0];
      const obj = objects.find((o) => o.id === objectId);
      if (obj && !obj.locked) {
        const { x, y } = screenToCanvas(e);
        resizeRef.current = {
          objectId,
          handleIndex: Number(resizeHandle.getAttribute('data-resize-handle')),
          startX: x,
          startY: y,
          orig: { x: obj.x, y: obj.y, width: obj.width, height: obj.height },
        };
        e.stopPropagation();
        return;
      }
    }

    const isMiddleClick = e.button === 1;
    if (activeTool === 'pan' || isMiddleClick || spaceHeld.current) {
      isPanning.current = true;
      panStart.current = { x: e.clientX, y: e.clientY };
      document.body.style.cursor = 'grabbing';
      return;
    }

    const { x, y } = screenToCanvas(e);

    if (activeTool === 'zoom') {
      const factor = e.altKey ? 0.8 : 1.25;
      const rect = canvasContainerRef.current?.getBoundingClientRect();
      if (rect) {
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const newZoom = Math.min(Math.max(viewport.zoom * factor, 0.1), 5);
        const dx = (mouseX - viewport.x) * (1 - newZoom / viewport.zoom);
        const dy = (mouseY - viewport.y) * (1 - newZoom / viewport.zoom);
        engine.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: newZoom });
      }
      return;
    }

    if (activeTool === 'group') {
      engine.groupSelected();
      engine.setActiveTool('select');
      return;
    }

    if (activeTool === 'select') {
      setSelectionBox({ x1: x, y1: y, x2: x, y2: y });
    } else if (activeTool === 'connector') {
      // start empty drag — actual connection starts from anchor points
      setSelectionBox(null);
    } else if (activeTool === 'pen') {
      drawingShape.current = true;
      drawStart.current = { x, y };
      penPoints.current = [{ x, y }];
      setDrawEnd({ x, y });
    } else {
      drawingShape.current = true;
      drawStart.current = { x, y };
      setDrawEnd({ x, y });

      if (['text', 'sticky-note', 'task', 'milestone', 'goal', 'project', 'date', 'person', 'image', 'link', 'file'].includes(activeTool)) {
        const { width, height, style } = getDefaultSizeAndStyle(activeTool);
        const objType = getObjectTypeFromTool(activeTool);
        const snapped = snapToGrid ? { x: Math.round(x / grid.size) * grid.size, y: Math.round(y / grid.size) * grid.size } : { x, y };
        const newId = engine.addObject({
          type: objType,
          x: snapped.x - width / 2,
          y: snapped.y - height / 2,
          width,
          height,
          rotation: 0,
          zIndex: objects.length,
          locked: false,
          hidden: false,
          style,
          text: objType === 'text' ? '' : objType,
          shapeKind: objType === 'shape' ? (activeTool as ShapeKind) : undefined,
        });
        drawingShape.current = false;
        setDrawEnd(null);
        engine.setActiveTool('select');
        engine.selectObject(newId);
        if (activeTool === 'text') {
          setEditingObjectId(newId);
          setEditingText('');
        }
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      engine.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom });
      panStart.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const { x, y } = screenToCanvas(e);

    if (resizeRef.current) {
      const r = resizeRef.current;
      const dx = x - r.startX;
      const dy = y - r.startY;
      let { x: nx, y: ny, width: nw, height: nh } = r.orig;
      switch (r.handleIndex) {
        case 0: nx = r.orig.x + dx; ny = r.orig.y + dy; nw = r.orig.width - dx; nh = r.orig.height - dy; break;
        case 1: ny = r.orig.y + dy; nh = r.orig.height - dy; break;
        case 2: ny = r.orig.y + dy; nw = r.orig.width + dx; nh = r.orig.height - dy; break;
        case 3: nw = r.orig.width + dx; break;
        case 4: nw = r.orig.width + dx; nh = r.orig.height + dy; break;
        case 5: nh = r.orig.height + dy; break;
        case 6: nx = r.orig.x + dx; nw = r.orig.width - dx; nh = r.orig.height + dy; break;
        case 7: nx = r.orig.x + dx; nw = r.orig.width - dx; break;
      }
      engine.updateObject(r.objectId, {
        x: nx,
        y: ny,
        width: Math.max(20, nw),
        height: Math.max(20, nh),
      });
      return;
    }

    if (selectionBox) {
      setSelectionBox((prev) => (prev ? { ...prev, x2: x, y2: y } : null));
    }

    if (drawingShape.current) {
      setDrawEnd({ x, y });
      if (activeTool === 'pen') {
        const last = penPoints.current[penPoints.current.length - 1];
        if (!last || Math.hypot(x - last.x, y - last.y) > 2) {
          penPoints.current = [...penPoints.current, { x, y }];
        }
      }
    }

    if (isDragging.current) {
      const dx = x - dragStartPos.current.x;
      const dy = y - dragStartPos.current.y;
      const snap = snapToGrid ? grid.size : 1;
      for (const obj of objects) {
        if (selectedIds.includes(obj.id) && dragObjectStartPositions.current[obj.id]) {
          const start = dragObjectStartPositions.current[obj.id];
          const newX = Math.round((start.x + dx) / snap) * snap;
          const newY = Math.round((start.y + dy) / snap) * snap;
          engine.updateObject(obj.id, { x: newX, y: newY });
        }
      }
    }

    if (draftConnection) {
      setDraftConnection((prev) => (prev ? { ...prev, toX: x, toY: y } : null));
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (isPanning.current) {
      isPanning.current = false;
      document.body.style.cursor = '';
    }

    if (resizeRef.current) {
      resizeRef.current = null;
      return;
    }

    if (selectionBox) {
      const minX = Math.min(selectionBox.x1, selectionBox.x2);
      const maxX = Math.max(selectionBox.x1, selectionBox.x2);
      const minY = Math.min(selectionBox.y1, selectionBox.y2);
      const maxY = Math.max(selectionBox.y1, selectionBox.y2);
      const moved = Math.abs(selectionBox.x2 - selectionBox.x1) + Math.abs(selectionBox.y2 - selectionBox.y1);
      if (moved > 4) {
        const toSelect = objects
          .filter((obj) => !obj.hidden && obj.x < maxX && obj.x + obj.width > minX && obj.y < maxY && obj.y + obj.height > minY)
          .map((o) => o.id);
        if (!e.shiftKey) {
          engine.selectObjects(toSelect);
        } else {
          engine.selectObjects(Array.from(new Set([...selectedIds, ...toSelect])));
        }
        setSelectedConnectionIds([]);
      } else {
        // Click on empty canvas clears selection
        if (!e.shiftKey) {
          engine.clearSelection();
          setSelectedConnectionIds([]);
        }
      }
      setSelectionBox(null);
    }

    if (drawingShape.current && drawEnd) {
      drawingShape.current = false;
      // Pen: freehand stroke from accumulated points
      if (activeTool === 'pen') {
        const pts = penPoints.current;
        penPoints.current = [];
        if (pts.length > 1) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const minX = Math.min(...xs);
          const minY = Math.min(...ys);
          const maxX = Math.max(...xs);
          const maxY = Math.max(...ys);
          const { style } = getDefaultSizeAndStyle('pen');
          const newId = engine.addObject({
            type: 'pen',
            x: minX,
            y: minY,
            width: Math.max(10, maxX - minX),
            height: Math.max(10, maxY - minY),
            rotation: 0,
            zIndex: objects.length,
            locked: false,
            hidden: false,
            style,
            text: '',
            points: pts,
          });
          engine.setActiveTool('select');
          engine.selectObject(newId);
        }
        setDrawEnd(null);
        return;
      }
      const x = Math.min(drawStart.current.x, drawEnd.x);
      const y = Math.min(drawStart.current.y, drawEnd.y);
      const width = Math.max(10, Math.abs(drawEnd.x - drawStart.current.x));
      const height = Math.max(10, Math.abs(drawEnd.y - drawStart.current.y));
      // Skip tiny drags for drag-to-create tools (click already created fixed-size objects)
      if (width < 5 && height < 5) {
        setDrawEnd(null);
        return;
      }
      const objType = getObjectTypeFromTool(activeTool);
      // click-created types already handled on mouse-down; only create drag types here
      if (['text', 'sticky-note', 'task', 'milestone', 'goal', 'project', 'date', 'person', 'image', 'link', 'file'].includes(activeTool)) {
        setDrawEnd(null);
        return;
      }
      const { style } = getDefaultSizeAndStyle(activeTool);
      const newId = engine.addObject({
        type: objType,
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex: objects.length,
        locked: false,
        hidden: false,
        style,
        text: '',
        shapeKind: objType === 'shape' ? (activeTool as ShapeKind) : undefined,
      });
      setDrawEnd(null);
      engine.setActiveTool('select');
      engine.selectObject(newId);
    }

    if (isDragging.current) {
      isDragging.current = false;
    }

    if (draftConnection) {
      const { x, y } = screenToCanvas(e);
      const target = findObjectAt(x, y);
      if (target && target.id !== draftConnection.fromObjectId) {
        engine.addConnection({
          sourceObjectId: draftConnection.fromObjectId,
          sourceAnchor: draftConnection.fromAnchor,
          targetObjectId: target.id,
          targetAnchor: 'left',
          connectorType: 'elbow',
          startArrow: 'none',
          endArrow: 'arrow',
          style: { stroke: '#94a3b8', strokeWidth: 2 },
        });
      }
      setDraftConnection(null);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const rect = canvasContainerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const newZoom = Math.min(Math.max(viewport.zoom * zoomFactor, 0.1), 5);
      const dx = (mouseX - viewport.x) * (1 - newZoom / viewport.zoom);
      const dy = (mouseY - viewport.y) * (1 - newZoom / viewport.zoom);
      engine.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: newZoom });
    } else {
      engine.setViewport({ x: viewport.x - e.deltaX, y: viewport.y - e.deltaY, zoom: viewport.zoom });
    }
  };

  const handleCanvasContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const { x, y } = screenToCanvas(e);
    const clickedObj = findObjectAt(x, y);
    if (clickedObj) {
      if (!selectedIds.includes(clickedObj.id)) {
        engine.selectObject(clickedObj.id);
      }
      setContextMenu({ x: e.clientX, y: e.clientY, objectId: clickedObj.id });
    } else {
      setContextMenu(null);
    }
  };

  const handleObjectMouseDown = (e: React.MouseEvent, obj: CanvasObject) => {
    if (e.button !== 0 || spaceHeld.current || activeTool === 'pan') return;
    if (obj.locked) return;
    if (activeTool === 'select') {
      e.stopPropagation();
      if (!selectedIds.includes(obj.id)) {
        if (e.shiftKey) {
          engine.selectObject(obj.id, true);
        } else {
          engine.selectObject(obj.id);
        }
      }
      isDragging.current = true;
      const { x, y } = screenToCanvas(e);
      dragStartPos.current = { x, y };
      const starts: Record<string, { x: number; y: number }> = {};
      for (const o of objects) {
        if (selectedIds.includes(o.id) || o.id === obj.id) {
          starts[o.id] = { x: o.x, y: o.y };
        }
      }
      dragObjectStartPositions.current = starts;
      setSelectionBox(null);
    }
  };

  const handleObjectDoubleClick = (_e: React.MouseEvent, obj: CanvasObject) => {
    if (obj.type === 'image') {
      const current = ((obj.liveData as Record<string, unknown> | undefined)?.src as string) ?? '';
      const next = window.prompt('Image URL (https://…)', current);
      if (next !== null) {
        engine.updateObject(obj.id, { liveData: { ...(obj.liveData ?? {}), src: next }, text: obj.text || 'Image' });
      }
      return;
    }
    if (obj.type === 'link') {
      const current = ((obj.liveData as Record<string, unknown> | undefined)?.url as string) ?? '';
      const next = window.prompt('Link URL (https://…)', current || 'https://');
      if (next !== null) {
        engine.updateObject(obj.id, { liveData: { ...(obj.liveData ?? {}), url: next } });
      }
      setEditingObjectId(obj.id);
      setEditingText(obj.text || '');
      return;
    }
    if (obj.type === 'file') {
      const next = window.prompt('File name', obj.text || 'File');
      if (next !== null) {
        engine.updateObject(obj.id, { text: next });
      }
      return;
    }
    setEditingObjectId(obj.id);
    setEditingText(obj.text || '');
  };

  const handleObjectContextMenu = (e: React.MouseEvent, obj: CanvasObject) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedIds.includes(obj.id)) {
      engine.selectObject(obj.id);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, objectId: obj.id });
  };

  const handleConnectionPointMouseDown = (_e: React.MouseEvent, obj: CanvasObject, anchor: AnchorPoint) => {
    const { x, y } = screenToCanvas(_e as unknown as React.MouseEvent);
    setDraftConnection({ fromObjectId: obj.id, fromAnchor: anchor, toX: x, toY: y });
  };

  const handleConnectionClick = (conn: CanvasConnection) => {
    setSelectedConnectionIds([conn.id]);
    engine.clearSelection();
  };

  const handleInlineTextSave = () => {
    if (editingObjectId) {
      engine.updateObject(editingObjectId, { text: editingText });
      setEditingObjectId(null);
    }
  };

  const gridBg = grid.enabled
    ? {
        backgroundImage: 'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
        backgroundSize: `${grid.size * viewport.zoom}px ${grid.size * viewport.zoom}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }
    : {};

  const getCursor = () => {
    if (spaceHeld.current || activeTool === 'pan') return isPanning.current ? 'grabbing' : 'grab';
    if (activeTool === 'zoom') return 'zoom-in';
    if (activeTool === 'pen') return 'crosshair';
    if (['rectangle', 'rounded-rectangle', 'circle', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'process', 'decision', 'data', 'document', 'database', 'terminator', 'line', 'arrow', 'frame', 'section'].includes(activeTool)) return 'crosshair';
    if (activeTool === 'connector') return 'crosshair';
    if (activeTool === 'text') return 'text';
    return 'default';
  };

  const selectedObjects = objects.filter((o) => selectedIds.includes(o.id));
  const selectedConnections = connections.filter((c) => selectedConnectionIds.includes(c.id));

  const renderEmptyState = () => {
    if (objects.length > 0) return null;
    return (
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ zIndex: 10 }}>
        <div className="bg-white/80 backdrop-blur-sm p-8 rounded-2xl border border-slate-200 shadow-sm text-center flex flex-col items-center max-w-md pointer-events-auto">
          <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-6">
            <Layers className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Your canvas is empty</h2>
          <p className="text-slate-500 mb-8">Choose a tool from the left to start building your roadmap</p>
          <div className="flex gap-3 w-full justify-center">
            <button onClick={() => engine.setActiveTool('rectangle')} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
              <Plus className="w-4 h-4" /> Add Shape
            </button>
            <button onClick={() => engine.setActiveTool('task')} className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors">
              <Plus className="w-4 h-4" /> Add Task
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 text-slate-900 overflow-hidden">
      <div className="h-12 border-b border-slate-200 bg-white flex items-center justify-between px-4 shrink-0 shadow-sm z-20 relative">
        <div className="flex items-center gap-4">
          <div className="font-bold text-blue-600 text-lg tracking-tight">Klyro</div>
          <div className="w-px h-5 bg-slate-200" />
          {isEditingName ? (
            <input
              autoFocus
              className="text-sm font-medium border-b border-blue-500 outline-none bg-transparent"
              value={roadmapName}
              onChange={(e) => setRoadmapName(e.target.value)}
              onBlur={() => setIsEditingName(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
            />
          ) : (
            <div className="text-sm font-medium cursor-text hover:bg-slate-100 px-2 py-1 rounded transition-colors" onClick={() => setIsEditingName(true)}>
              {roadmapName}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
            {saveStatus === 'saved' && <><div className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Saved</>}
            {saveStatus === 'saving' && <><div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" /> Saving...</>}
            {saveStatus === 'error' && <><div className="w-1.5 h-1.5 rounded-full bg-red-500" /> Error saving</>}
          </div>
          <div className="w-px h-5 bg-slate-200 mx-1" />
          <button onClick={onShare} className="text-sm font-medium text-slate-700 flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 rounded-md transition-colors">
            <Share2 className="w-4 h-4" /> Share
          </button>
          <div className="relative">
            <button onClick={() => setShowExportMenu(!showExportMenu)} className="text-sm font-medium text-slate-700 flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 rounded-md transition-colors">
              <Download className="w-4 h-4" /> Export <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1 w-32 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-50">
                {(['png', 'svg', 'pdf', 'json'] as const).map((fmt) => (
                  <button key={fmt} onClick={() => { onExport(fmt, objects, connections); setShowExportMenu(false); }} className="w-full text-left px-4 py-2 text-sm hover:bg-slate-50 uppercase text-slate-700">
                    {fmt}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button onClick={onVersionHistory} className="text-slate-500 hover:text-slate-900 p-1.5 hover:bg-slate-100 rounded-md transition-colors" title="Version History">
            <History className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-slate-200 mx-1" />
          {onClose && (
            <button onClick={onClose} className="text-slate-500 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-md transition-colors">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        {showTools ? (
          <CanvasToolPanel
            activeTool={activeTool}
            onToolSelect={engine.setActiveTool}
            onGroupAction={() => engine.groupSelected()}
            onClose={() => setShowTools(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowTools(true)}
            className="absolute left-3 top-3 z-30 flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl shadow-sm text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition"
          >
            <Layers className="w-4 h-4" /> Tools
          </button>
        )}

        <div
          ref={canvasContainerRef}
          className="flex-1 relative overflow-hidden bg-slate-50 outline-none"
          style={{ cursor: getCursor() }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onContextMenu={handleCanvasContextMenu}
          tabIndex={0}
        >
          {renderEmptyState()}

          <div
            className="absolute origin-top-left will-change-transform"
            style={{ width: 4000, height: 4000, transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`, ...gridBg }}
          >
            {objects.filter((o) => o.type === 'frame' || o.type === 'section').map((obj) => (
              <CanvasObjectRenderer
                key={obj.id}
                obj={obj}
                isSelected={selectedIds.includes(obj.id)}
                zoom={viewport.zoom}
                onMouseDown={handleObjectMouseDown}
                onDoubleClick={handleObjectDoubleClick}
                onContextMenu={handleObjectContextMenu}
                onConnectionPointMouseDown={handleConnectionPointMouseDown}
                showConnectionPoints={activeTool === 'connector'}
              />
            ))}

            <CanvasConnectors
              connections={connections}
              objects={objects}
              selectedIds={selectedConnectionIds}
              zoom={viewport.zoom}
              draftConnection={draftConnection}
              onConnectionClick={handleConnectionClick}
            />

            {[...objects].filter((o) => o.type !== 'frame' && o.type !== 'section').sort((a, b) => a.zIndex - b.zIndex).map((obj) => (
              <CanvasObjectRenderer
                key={obj.id}
                obj={obj}
                isSelected={selectedIds.includes(obj.id)}
                zoom={viewport.zoom}
                onMouseDown={handleObjectMouseDown}
                onDoubleClick={handleObjectDoubleClick}
                onContextMenu={handleObjectContextMenu}
                onConnectionPointMouseDown={handleConnectionPointMouseDown}
                showConnectionPoints={activeTool === 'connector'}
              />
            ))}

            {editingObjectId && (() => {
              const obj = objects.find((o) => o.id === editingObjectId);
              if (!obj) return null;
              return (
                <textarea
                  autoFocus
                  className="absolute z-50 bg-white/90 outline-none resize-none m-0 p-2 border border-blue-400 rounded"
                  style={{
                    left: obj.x,
                    top: obj.y,
                    width: obj.width,
                    height: obj.height,
                    color: obj.style?.textColor || '#000',
                    fontSize: obj.style?.fontSize || 14,
                    textAlign: (obj.style?.textAlign as 'left' | 'center' | 'right') || 'center',
                    fontFamily: 'inherit',
                  }}
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  onBlur={handleInlineTextSave}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleInlineTextSave();
                    }
                    e.stopPropagation();
                  }}
                />
              );
            })()}

            {drawingShape.current && drawEnd && (
              <div
                className="absolute border-2 border-blue-500 border-dashed bg-blue-500/10 pointer-events-none"
                style={{
                  left: Math.min(drawStart.current.x, drawEnd.x),
                  top: Math.min(drawStart.current.y, drawEnd.y),
                  width: Math.abs(drawEnd.x - drawStart.current.x),
                  height: Math.abs(drawEnd.y - drawStart.current.y),
                  borderRadius: activeTool === 'circle' ? '50%' : 4,
                }}
              />
            )}

            {selectionBox && (
              <div
                className="absolute border border-blue-500 bg-blue-500/10 pointer-events-none"
                style={{
                  left: Math.min(selectionBox.x1, selectionBox.x2),
                  top: Math.min(selectionBox.y1, selectionBox.y2),
                  width: Math.abs(selectionBox.x2 - selectionBox.x1),
                  height: Math.abs(selectionBox.y2 - selectionBox.y1),
                }}
              />
            )}
          </div>

          <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-xl shadow-lg overflow-hidden pointer-events-auto" style={{ width: 160, height: 90 }}>
            <div
              className="w-full h-full relative cursor-pointer"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const mapX = (e.clientX - rect.left) / 160;
                const mapY = (e.clientY - rect.top) / 90;
                engine.setViewport({ x: -(mapX * 4000) + 80, y: -(mapY * 4000) + 45, zoom: viewport.zoom });
              }}
            >
              {objects.map((obj) => (
                <div key={obj.id} className="absolute bg-slate-300 rounded-sm" style={{ left: `${(obj.x / 4000) * 100}%`, top: `${(obj.y / 4000) * 100}%`, width: `${Math.max(1, (obj.width / 4000) * 100)}%`, height: `${Math.max(2, (obj.height / 4000) * 100)}%` }} />
              ))}
            </div>
          </div>

          {contextMenu && (
            <div
              className="fixed bg-white border border-slate-200 rounded-lg shadow-xl py-1 min-w-[180px] text-sm z-[60]"
              style={{ left: contextMenu.x, top: contextMenu.y }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { setEditingObjectId(contextMenu.objectId); setEditingText(objects.find((o) => o.id === contextMenu.objectId)?.text || ''); setContextMenu(null); }}>Edit text</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.duplicateSelected(); setContextMenu(null); }}>Duplicate</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.bringToFront(contextMenu.objectId); setContextMenu(null); }}>Bring to front</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.sendToBack(contextMenu.objectId); setContextMenu(null); }}>Send to back</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { const o = objects.find((x) => x.id === contextMenu.objectId); if (o) engine.lockObject(o.id, !o.locked); setContextMenu(null); }}>Lock / unlock</button>
              <button className="w-full text-left px-4 py-2 hover:bg-slate-50" onClick={() => { engine.groupSelected(); setContextMenu(null); }}>Group selected</button>
              <div className="h-px bg-slate-200 my-1" />
              {onConvertToTask && (
                <button className="w-full text-left px-4 py-2 hover:bg-slate-50 text-blue-600" onClick={() => { onConvertToTask(contextMenu.objectId); setContextMenu(null); }}>Convert to Task</button>
              )}
              <div className="h-px bg-slate-200 my-1" />
              <button className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-600" onClick={() => { engine.deleteSelected(); setContextMenu(null); }}>Delete</button>
            </div>
          )}
        </div>

        {(selectedIds.length > 0 || selectedConnectionIds.length > 0) && (
          <CanvasPropertiesPanel
            selectedObjects={selectedObjects}
            selectedConnections={selectedConnections}
            onUpdateObject={(id, updates) => engine.updateObject(id, updates)}
            onUpdateConnection={(id, updates) => engine.updateConnection(id, updates)}
            onDeleteObject={(id) => engine.deleteObject(id)}
            onDeleteConnection={(id) => { engine.deleteConnection(id); setSelectedConnectionIds((prev) => prev.filter((x) => x !== id)); }}
            onDuplicateObject={(id) => engine.duplicateObject(id)}
            onBringForward={(id) => engine.bringForward(id)}
            onSendBackward={(id) => engine.sendBackward(id)}
            onBringToFront={(id) => engine.bringToFront(id)}
            onSendToBack={(id) => engine.sendToBack(id)}
            onLockObject={(id, locked) => engine.lockObject(id, locked)}
            onHideObject={(id, hidden) => engine.hideObject(id, hidden)}
            onConvertToTask={onConvertToTask}
            roadmapName={roadmapName}
            gridEnabled={grid.enabled}
            snapEnabled={snapToGrid}
            onGridToggle={(v) => engine.setGrid(v)}
            onSnapToggle={(v) => engine.setSnapToGrid(v)}
            zoom={viewport.zoom}
            onZoomIn={() => engine.zoomIn()}
            onZoomOut={() => engine.zoomOut()}
            onZoomToFit={() => {
              const el = canvasContainerRef.current;
              engine.zoomToFit(el?.clientWidth ?? 800, el?.clientHeight ?? 600);
            }}
            onAlignSelected={(a) => engine.alignSelected(a)}
            onDistributeSelected={(d) => engine.distributeSelected(d)}
          />
        )}
      </div>

      <div className="h-10 bg-white border-t border-slate-200 flex items-center gap-3 px-4 shrink-0 z-20">
        <div className="flex items-center gap-1">
          <button className="p-1.5 hover:bg-slate-100 rounded text-slate-600" onClick={() => engine.zoomOut()}>
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-medium text-slate-600 w-12 text-center select-none">{Math.round(viewport.zoom * 100)}%</span>
          <button className="p-1.5 hover:bg-slate-100 rounded text-slate-600" onClick={() => engine.zoomIn()}>
            <ZoomIn className="w-4 h-4" />
          </button>
          <button className="p-1.5 hover:bg-slate-100 rounded text-slate-600 ml-1" title="Fit to screen" onClick={() => { const el = canvasContainerRef.current; engine.zoomToFit(el?.clientWidth ?? 800, el?.clientHeight ?? 600); }}>
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
        <div className="w-px h-4 bg-slate-200 mx-2" />
        <div className="flex items-center gap-1">
          <button className={`p-1.5 rounded transition-colors ${grid.enabled ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-100'}`} title="Toggle Grid" onClick={() => engine.setGrid(!grid.enabled)}>
            <Grid className="w-4 h-4" />
          </button>
          <button className={`p-1.5 rounded transition-colors ${snapToGrid ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-100'}`} title="Snap to Grid" onClick={() => engine.setSnapToGrid(!snapToGrid)}>
            <Magnet className="w-4 h-4" />
          </button>
        </div>
        <div className="w-px h-4 bg-slate-200 mx-2" />
        <div className="flex items-center gap-1">
          <button className={`p-1.5 rounded transition-colors ${canUndo ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300'}`} disabled={!canUndo} onClick={() => engine.undo()}>
            <Undo2 className="w-4 h-4" />
          </button>
          <button className={`p-1.5 rounded transition-colors ${canRedo ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300'}`} disabled={!canRedo} onClick={() => engine.redo()}>
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1" />
        <div className="text-xs font-medium text-slate-500">
          {selectedIds.length > 0 ? `${selectedIds.length} selected` : `${objects.length} objects`}
        </div>
      </div>
    </div>
  );
}
