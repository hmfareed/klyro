'use client';

import { useReducer, useState, useCallback, useRef } from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CanvasObjectType =
  | 'shape'
  | 'text'
  | 'connector'
  | 'sticky-note'
  | 'frame'
  | 'section'
  | 'task'
  | 'milestone'
  | 'goal'
  | 'project'
  | 'date'
  | 'person'
  | 'image'
  | 'link'
  | 'file'
  | 'pen'
  | 'line'
  | 'arrow'
  | 'header'
  | 'phase'
  | 'metric'
  | 'progress'
  | 'team'
  | 'release';

export type ShapeKind =
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'process'
  | 'decision'
  | 'data'
  | 'document'
  | 'database'
  | 'terminator';

export type ConnectorType = 'straight' | 'curved' | 'elbow' | 'bezier';
export type ArrowType = 'none' | 'arrow' | 'circle' | 'diamond';
export type AnchorPoint = 'top' | 'right' | 'bottom' | 'left' | 'center';

export type ToolType =
  | 'select'
  | 'pan'
  | 'zoom'
  | 'pen'
  | 'line'
  | 'connector'
  | 'arrow'
  | 'text'
  | 'rectangle'
  | 'rounded-rectangle'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'hexagon'
  | 'star'
  | 'process'
  | 'decision'
  | 'data'
  | 'document'
  | 'database'
  | 'terminator'
  | 'sticky-note'
  | 'frame'
  | 'section'
  | 'group'
  | 'task'
  | 'milestone'
  | 'goal'
  | 'project'
  | 'date'
  | 'person'
  | 'image'
  | 'link'
  | 'file'
  | 'header'
  | 'phase'
  | 'metric'
  | 'progress'
  | 'team'
  | 'release';

export interface CanvasStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  borderRadius?: number;
  fontSize?: number;
  fontWeight?: string;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  accentColor?: string;
  shadow?: 'none' | 'soft' | 'medium';
}

export type TaskDisplayMode = 'compact' | 'standard' | 'detailed' | 'progress' | 'minimal' | 'timeline';

export interface CanvasObject {
  id: string;
  type: CanvasObjectType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  locked: boolean;
  hidden: boolean;
  style: CanvasStyle;
  text?: string;
  shapeKind?: ShapeKind;
  points?: { x: number; y: number }[];
  frameId?: string | null;
  linkedTaskId?: string | null;
  linkedMilestoneId?: string | null;
  linkedProjectId?: string | null;
  liveData?: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface CanvasConnection {
  id: string;
  sourceObjectId: string;
  targetObjectId: string;
  sourceAnchor: AnchorPoint;
  targetAnchor: AnchorPoint;
  connectorType: ConnectorType;
  startArrow: ArrowType;
  endArrow: ArrowType;
  label?: string;
  style: CanvasStyle;
  semanticType?: string;
}

export interface CanvasEngineState {
  objects: CanvasObject[];
  connections: CanvasConnection[];
  selectedIds: string[];
  activeTool: ToolType;
  viewport: { x: number; y: number; zoom: number };
  grid: { enabled: boolean; size: number };
  snapToGrid: boolean;
  isDragging: boolean;
  isConnecting: boolean;
}

export interface CanvasEngineAPI {
  state: CanvasEngineState;

  // Tool
  setActiveTool(tool: ToolType): void;

  // Object CRUD
  addObject(obj: Omit<CanvasObject, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): string;
  updateObject(id: string, updates: Partial<CanvasObject>, options?: { recordHistory?: boolean }): void;
  deleteObject(id: string): void;
  deleteSelected(): void;

  // Selection
  selectObject(id: string, multi?: boolean): void;
  selectObjects(ids: string[]): void;
  selectAll(): void;
  clearSelection(): void;
  selectNone(): void;

  // Movement
  moveObject(id: string, dx: number, dy: number): void;
  moveSelected(dx: number, dy: number): void;

  // Duplication
  duplicateObject(id: string): string;
  duplicateSelected(): void;

  // Z-order
  bringForward(id: string): void;
  sendBackward(id: string): void;
  bringToFront(id: string): void;
  sendToBack(id: string): void;

  // Visibility / lock
  lockObject(id: string, locked: boolean): void;
  hideObject(id: string, hidden: boolean): void;

  // Connections
  addConnection(conn: Omit<CanvasConnection, 'id'>): string;
  updateConnection(id: string, updates: Partial<CanvasConnection>, options?: { recordHistory?: boolean }): void;
  deleteConnection(id: string): void;

  // Viewport
  setViewport(x: number, y: number, zoom: number): void;
  setViewport(viewport: { x: number; y: number; zoom: number }): void;
  panBy(dx: number, dy: number): void;
  zoomTo(zoom: number, cx?: number, cy?: number): void;
  zoomIn(): void;
  zoomOut(): void;
  zoomToFit(canvasWidth: number, canvasHeight: number): void;

  // Grid / snap
  setGrid(enabled: boolean, size?: number): void;
  setSnapToGrid(snap: boolean): void;
  snapPoint(x: number, y: number): { x: number; y: number };

  // History
  undo(): void;
  redo(): void;
  canUndo: boolean;
  canRedo: boolean;

  // Coordinate conversion
  screenToCanvas(sx: number, sy: number): { x: number; y: number };
  canvasToScreen(cx: number, cy: number): { x: number; y: number };

  // Geometry helpers
  getObjectAnchorPoint(obj: CanvasObject, anchor: AnchorPoint): { x: number; y: number };
  getConnectionPath(conn: CanvasConnection): string;

  // Bulk setters
  setObjects(objects: CanvasObject[]): void;
  setConnections(connections: CanvasConnection[]): void;

  // Group / frame
  groupSelected(): string;
  ungroupFrame(frameId: string): void;

  // Align / distribute
  alignSelected(alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom'): void;
  distributeSelected(direction: 'horizontal' | 'vertical'): void;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Generates a unique ID as a 24-hex Mongo-ObjectId-compatible string,
 * so canvas-created objects can be used directly as document _ids on save
 * (preserving connections across autosaves without id remapping). */
function genId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = crypto.getRandomValues(new Uint8Array(12));
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* fall through */ }
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 24).padEnd(24, '0');
  }
  let hex = '';
  while (hex.length < 24) hex += Math.floor(Math.random() * 0xffffffff).toString(16);
  return hex.slice(0, 24);
}

const ZOOM_STEP = 0.15;
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 4.0;
const HISTORY_LIMIT = 50;

function clampZoom(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

// ---------------------------------------------------------------------------
// Reducer types
// ---------------------------------------------------------------------------

interface CanvasReducerState {
  objects: CanvasObject[];
  connections: CanvasConnection[];
  selectedIds: string[];
  isDragging: boolean;
  isConnecting: boolean;
}

type CanvasAction =
  | { type: 'SET_OBJECTS'; objects: CanvasObject[] }
  | { type: 'SET_CONNECTIONS'; connections: CanvasConnection[] }
  | { type: 'ADD_OBJECT'; obj: CanvasObject }
  | { type: 'UPDATE_OBJECT'; id: string; updates: Partial<CanvasObject> }
  | { type: 'DELETE_OBJECT'; id: string }
  | { type: 'DELETE_OBJECTS'; ids: string[] }
  | { type: 'SELECT_OBJECT'; id: string; multi: boolean }
  | { type: 'SELECT_ALL' }
  | { type: 'CLEAR_SELECTION' }
  | { type: 'MOVE_OBJECT'; id: string; dx: number; dy: number }
  | { type: 'MOVE_SELECTED'; dx: number; dy: number }
  | { type: 'BRING_FORWARD'; id: string }
  | { type: 'SEND_BACKWARD'; id: string }
  | { type: 'BRING_TO_FRONT'; id: string }
  | { type: 'SEND_TO_BACK'; id: string }
  | { type: 'LOCK_OBJECT'; id: string; locked: boolean }
  | { type: 'HIDE_OBJECT'; id: string; hidden: boolean }
  | { type: 'ADD_CONNECTION'; conn: CanvasConnection }
  | { type: 'UPDATE_CONNECTION'; id: string; updates: Partial<CanvasConnection> }
  | { type: 'DELETE_CONNECTION'; id: string }
  | { type: 'SET_IS_DRAGGING'; value: boolean }
  | { type: 'SET_IS_CONNECTING'; value: boolean }
  | { type: 'REPLACE_STATE'; objects: CanvasObject[]; connections: CanvasConnection[] }
  | { type: 'ALIGN_SELECTED'; alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom' }
  | { type: 'DISTRIBUTE_SELECTED'; direction: 'horizontal' | 'vertical' }
  | { type: 'UNGROUP_FRAME'; frameId: string }
  | {
      type: 'GROUP_SELECTED';
      frame: CanvasObject;
      memberIds: string[];
    };

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

function canvasReducer(state: CanvasReducerState, action: CanvasAction): CanvasReducerState {
  switch (action.type) {
    case 'SET_OBJECTS':
      return { ...state, objects: action.objects };

    case 'SET_CONNECTIONS':
      return { ...state, connections: action.connections };

    case 'ADD_OBJECT':
      return { ...state, objects: [...state.objects, action.obj] };

    case 'UPDATE_OBJECT': {
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          o.id === action.id ? { ...o, ...action.updates, updatedAt: now } : o
        ),
      };
    }

    case 'DELETE_OBJECT': {
      const remaining = state.objects.filter((o) => o.id !== action.id);
      const remainingConns = state.connections.filter(
        (c) => c.sourceObjectId !== action.id && c.targetObjectId !== action.id
      );
      const newSelected = state.selectedIds.filter((id) => id !== action.id);
      return { ...state, objects: remaining, connections: remainingConns, selectedIds: newSelected };
    }

    case 'DELETE_OBJECTS': {
      const idSet = new Set(action.ids);
      const remaining = state.objects.filter((o) => !idSet.has(o.id));
      const remainingConns = state.connections.filter(
        (c) => !idSet.has(c.sourceObjectId) && !idSet.has(c.targetObjectId)
      );
      const newSelected = state.selectedIds.filter((id) => !idSet.has(id));
      return { ...state, objects: remaining, connections: remainingConns, selectedIds: newSelected };
    }

    case 'SELECT_OBJECT': {
      if (action.multi) {
        const already = state.selectedIds.includes(action.id);
        const newSelected = already
          ? state.selectedIds.filter((id) => id !== action.id)
          : [...state.selectedIds, action.id];
        return { ...state, selectedIds: newSelected };
      }
      return { ...state, selectedIds: [action.id] };
    }

    case 'SELECT_ALL':
      return { ...state, selectedIds: state.objects.map((o) => o.id) };

    case 'CLEAR_SELECTION':
      return { ...state, selectedIds: [] };

    case 'MOVE_OBJECT': {
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          o.id === action.id && !o.locked
            ? { ...o, x: o.x + action.dx, y: o.y + action.dy, updatedAt: now }
            : o
        ),
      };
    }

    case 'MOVE_SELECTED': {
      const selectedSet = new Set(state.selectedIds);
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          selectedSet.has(o.id) && !o.locked
            ? { ...o, x: o.x + action.dx, y: o.y + action.dy, updatedAt: now }
            : o
        ),
      };
    }

    case 'BRING_FORWARD': {
      const sorted = [...state.objects].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((o) => o.id === action.id);
      if (idx === -1 || idx === sorted.length - 1) return state;
      const next = sorted[idx + 1];
      const current = sorted[idx];
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) => {
          if (o.id === current.id) return { ...o, zIndex: next.zIndex, updatedAt: now };
          if (o.id === next.id) return { ...o, zIndex: current.zIndex, updatedAt: now };
          return o;
        }),
      };
    }

    case 'SEND_BACKWARD': {
      const sorted = [...state.objects].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((o) => o.id === action.id);
      if (idx <= 0) return state;
      const prev = sorted[idx - 1];
      const current = sorted[idx];
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) => {
          if (o.id === current.id) return { ...o, zIndex: prev.zIndex, updatedAt: now };
          if (o.id === prev.id) return { ...o, zIndex: current.zIndex, updatedAt: now };
          return o;
        }),
      };
    }

    case 'BRING_TO_FRONT': {
      const maxZ = state.objects.reduce((m, o) => Math.max(m, o.zIndex), 0);
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          o.id === action.id ? { ...o, zIndex: maxZ + 1, updatedAt: now } : o
        ),
      };
    }

    case 'SEND_TO_BACK': {
      const minZ = state.objects.reduce((m, o) => Math.min(m, o.zIndex), Infinity);
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          o.id === action.id ? { ...o, zIndex: minZ - 1, updatedAt: now } : o
        ),
      };
    }

    case 'LOCK_OBJECT': {
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          o.id === action.id ? { ...o, locked: action.locked, updatedAt: now } : o
        ),
      };
    }

    case 'HIDE_OBJECT': {
      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) =>
          o.id === action.id ? { ...o, hidden: action.hidden, updatedAt: now } : o
        ),
      };
    }

    case 'ADD_CONNECTION':
      return { ...state, connections: [...state.connections, action.conn] };

    case 'UPDATE_CONNECTION':
      return {
        ...state,
        connections: state.connections.map((c) =>
          c.id === action.id ? { ...c, ...action.updates } : c
        ),
      };

    case 'DELETE_CONNECTION':
      return {
        ...state,
        connections: state.connections.filter((c) => c.id !== action.id),
      };

    case 'SET_IS_DRAGGING':
      return { ...state, isDragging: action.value };

    case 'SET_IS_CONNECTING':
      return { ...state, isConnecting: action.value };

    case 'REPLACE_STATE':
      return { ...state, objects: action.objects, connections: action.connections };

    case 'ALIGN_SELECTED': {
      const selectedSet = new Set(state.selectedIds);
      const targets = state.objects.filter((o) => selectedSet.has(o.id) && !o.locked);
      if (targets.length < 2) return state;

      let refValue: number;
      switch (action.alignment) {
        case 'left':
          refValue = Math.min(...targets.map((o) => o.x));
          break;
        case 'right':
          refValue = Math.max(...targets.map((o) => o.x + o.width));
          break;
        case 'center-h': {
          const minX = Math.min(...targets.map((o) => o.x));
          const maxX = Math.max(...targets.map((o) => o.x + o.width));
          refValue = (minX + maxX) / 2;
          break;
        }
        case 'top':
          refValue = Math.min(...targets.map((o) => o.y));
          break;
        case 'bottom':
          refValue = Math.max(...targets.map((o) => o.y + o.height));
          break;
        case 'center-v': {
          const minY = Math.min(...targets.map((o) => o.y));
          const maxY = Math.max(...targets.map((o) => o.y + o.height));
          refValue = (minY + maxY) / 2;
          break;
        }
        default:
          return state;
      }

      const now = Date.now();
      return {
        ...state,
        objects: state.objects.map((o) => {
          if (!selectedSet.has(o.id) || o.locked) return o;
          let newX = o.x;
          let newY = o.y;
          switch (action.alignment) {
            case 'left':
              newX = refValue;
              break;
            case 'right':
              newX = refValue - o.width;
              break;
            case 'center-h':
              newX = refValue - o.width / 2;
              break;
            case 'top':
              newY = refValue;
              break;
            case 'bottom':
              newY = refValue - o.height;
              break;
            case 'center-v':
              newY = refValue - o.height / 2;
              break;
          }
          return { ...o, x: newX, y: newY, updatedAt: now };
        }),
      };
    }

    case 'DISTRIBUTE_SELECTED': {
      const selectedSet = new Set(state.selectedIds);
      const targets = state.objects
        .filter((o) => selectedSet.has(o.id) && !o.locked)
        .sort((a, b) =>
          action.direction === 'horizontal' ? a.x - b.x : a.y - b.y
        );
      if (targets.length < 3) return state;

      const now = Date.now();
      const updatedPositions = new Map<string, { x: number; y: number }>();

      if (action.direction === 'horizontal') {
        const totalWidth = targets.reduce((s, o) => s + o.width, 0);
        const firstX = targets[0].x;
        const lastX = targets[targets.length - 1].x + targets[targets.length - 1].width;
        const totalSpace = lastX - firstX - totalWidth;
        const gap = totalSpace / (targets.length - 1);
        let cursor = firstX;
        for (const obj of targets) {
          updatedPositions.set(obj.id, { x: cursor, y: obj.y });
          cursor += obj.width + gap;
        }
      } else {
        const totalHeight = targets.reduce((s, o) => s + o.height, 0);
        const firstY = targets[0].y;
        const lastY = targets[targets.length - 1].y + targets[targets.length - 1].height;
        const totalSpace = lastY - firstY - totalHeight;
        const gap = totalSpace / (targets.length - 1);
        let cursor = firstY;
        for (const obj of targets) {
          updatedPositions.set(obj.id, { x: obj.x, y: cursor });
          cursor += obj.height + gap;
        }
      }

      return {
        ...state,
        objects: state.objects.map((o) => {
          const pos = updatedPositions.get(o.id);
          if (!pos) return o;
          return { ...o, x: pos.x, y: pos.y, updatedAt: now };
        }),
      };
    }

    case 'GROUP_SELECTED': {
      const memberSet = new Set(action.memberIds);
      const now = Date.now();
      return {
        ...state,
        objects: [
          ...state.objects.map((o) =>
            memberSet.has(o.id) ? { ...o, frameId: action.frame.id, updatedAt: now } : o
          ),
          action.frame,
        ],
        selectedIds: [action.frame.id],
      };
    }

    case 'UNGROUP_FRAME': {
      const now = Date.now();
      return {
        ...state,
        objects: state.objects
          .map((o) => (o.frameId === action.frameId ? { ...o, frameId: null, updatedAt: now } : o))
          .filter((o) => o.id !== action.frameId),
        selectedIds: state.selectedIds.filter((id) => id !== action.frameId),
      };
    }

    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// History snapshot type
// ---------------------------------------------------------------------------

interface HistorySnapshot {
  objects: CanvasObject[];
  connections: CanvasConnection[];
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useCanvasEngine(
  initialObjectsOrOpts: CanvasObject[] | { initialObjects?: CanvasObject[]; initialConnections?: CanvasConnection[] },
  initialConnectionsArg?: CanvasConnection[]
): CanvasEngineAPI {
  const rawObjects = Array.isArray(initialObjectsOrOpts)
    ? initialObjectsOrOpts
    : (initialObjectsOrOpts?.initialObjects ?? []);
  const rawConnections = Array.isArray(initialObjectsOrOpts)
    ? (initialConnectionsArg ?? [])
    : (initialObjectsOrOpts?.initialConnections ?? []);

  const initialObjects = Array.from(new Map(rawObjects.map((o, i) => [o.id || `obj-${i}`, o])).values());
  const initialConnections = Array.from(new Map(rawConnections.map((c, i) => [c.id || `conn-${i}`, c])).values());

  const [reducerState, dispatch] = useReducer(canvasReducer, {
    objects: initialObjects,
    connections: initialConnections,
    selectedIds: [],
    isDragging: false,
    isConnecting: false,
  });

  const [activeTool, setActiveToolState] = useState<ToolType>('select');
  const [viewport, setViewportState] = useState<{ x: number; y: number; zoom: number }>({
    x: 0,
    y: 0,
    zoom: 1,
  });
  const [grid, setGridState] = useState<{ enabled: boolean; size: number }>({
    enabled: true,
    size: 20,
  });
  const [snapToGrid, setSnapToGridState] = useState<boolean>(false);

  const historyRef = useRef<HistorySnapshot[]>([]);
  const futureRef = useRef<HistorySnapshot[]>([]);

  // ---------------------------------------------------------------------------
  // History helpers
  // ---------------------------------------------------------------------------

  /** Call before every mutation that should be undoable. */
  const pushHistory = useCallback(
    (objects: CanvasObject[], connections: CanvasConnection[]) => {
      historyRef.current = [
        ...historyRef.current.slice(-(HISTORY_LIMIT - 1)),
        { objects, connections },
      ];
      futureRef.current = [];
    },
    []
  );

  // ---------------------------------------------------------------------------
  // Tool
  // ---------------------------------------------------------------------------

  const setActiveTool = useCallback((tool: ToolType) => {
    setActiveToolState(tool);
  }, []);

  // ---------------------------------------------------------------------------
  // Object CRUD
  // ---------------------------------------------------------------------------

  const addObject = useCallback(
    (obj: Omit<CanvasObject, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): string => {
      pushHistory(reducerState.objects, reducerState.connections);
      const id = (obj as { id?: string }).id || genId();
      const now = Date.now();
      const { id: _ignored, ...rest } = obj as { id?: string } & Record<string, unknown>;
      const newObj: CanvasObject = { ...(rest as Omit<CanvasObject, 'id' | 'createdAt' | 'updatedAt'>), id, createdAt: now, updatedAt: now };
      dispatch({ type: 'ADD_OBJECT', obj: newObj });
      return id;
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const updateObject = useCallback(
    (id: string, updates: Partial<CanvasObject>, options?: { recordHistory?: boolean }) => {
      if (options?.recordHistory !== false) {
        pushHistory(reducerState.objects, reducerState.connections);
      }
      dispatch({ type: 'UPDATE_OBJECT', id, updates });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const deleteObject = useCallback(
    (id: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'DELETE_OBJECT', id });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const deleteSelected = useCallback(() => {
    if (reducerState.selectedIds.length === 0) return;
    pushHistory(reducerState.objects, reducerState.connections);
    dispatch({ type: 'DELETE_OBJECTS', ids: reducerState.selectedIds });
  }, [reducerState.selectedIds, reducerState.objects, reducerState.connections, pushHistory]);

  // ---------------------------------------------------------------------------
  // Selection
  // ---------------------------------------------------------------------------

  const selectObject = useCallback((id: string, multi = false) => {
    dispatch({ type: 'SELECT_OBJECT', id, multi });
  }, []);

  const selectObjects = useCallback((ids: string[]) => {
    dispatch({ type: 'CLEAR_SELECTION' });
    for (const id of ids) {
      dispatch({ type: 'SELECT_OBJECT', id, multi: true });
    }
  }, []);

  const selectAll = useCallback(() => {
    dispatch({ type: 'SELECT_ALL' });
  }, []);

  const clearSelection = useCallback(() => {
    dispatch({ type: 'CLEAR_SELECTION' });
  }, []);

  const selectNone = useCallback(() => {
    dispatch({ type: 'CLEAR_SELECTION' });
  }, []);

  // ---------------------------------------------------------------------------
  // Movement
  // ---------------------------------------------------------------------------

  const moveObject = useCallback(
    (id: string, dx: number, dy: number) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'MOVE_OBJECT', id, dx, dy });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const moveSelected = useCallback(
    (dx: number, dy: number) => {
      if (reducerState.selectedIds.length === 0) return;
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'MOVE_SELECTED', dx, dy });
    },
    [reducerState.selectedIds, reducerState.objects, reducerState.connections, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // Duplication
  // ---------------------------------------------------------------------------

  const duplicateObject = useCallback(
    (id: string): string => {
      const source = reducerState.objects.find((o) => o.id === id);
      if (!source) return '';
      pushHistory(reducerState.objects, reducerState.connections);
      const newId = genId();
      const now = Date.now();
      const duplicate: CanvasObject = {
        ...source,
        id: newId,
        x: source.x + 20,
        y: source.y + 20,
        createdAt: now,
        updatedAt: now,
      };
      dispatch({ type: 'ADD_OBJECT', obj: duplicate });
      dispatch({ type: 'SELECT_OBJECT', id: newId, multi: false });
      return newId;
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const duplicateSelected = useCallback(() => {
    if (reducerState.selectedIds.length === 0) return;
    pushHistory(reducerState.objects, reducerState.connections);
    const now = Date.now();
    const newIds: string[] = [];
    for (const id of reducerState.selectedIds) {
      const source = reducerState.objects.find((o) => o.id === id);
      if (!source) continue;
      const newId = genId();
      newIds.push(newId);
      const duplicate: CanvasObject = {
        ...source,
        id: newId,
        x: source.x + 20,
        y: source.y + 20,
        createdAt: now,
        updatedAt: now,
      };
      dispatch({ type: 'ADD_OBJECT', obj: duplicate });
    }
    // Select the duplicated objects
    dispatch({ type: 'CLEAR_SELECTION' });
    for (const newId of newIds) {
      dispatch({ type: 'SELECT_OBJECT', id: newId, multi: true });
    }
  }, [reducerState.selectedIds, reducerState.objects, reducerState.connections, pushHistory]);

  // ---------------------------------------------------------------------------
  // Z-order
  // ---------------------------------------------------------------------------

  const bringForward = useCallback(
    (id: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'BRING_FORWARD', id });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const sendBackward = useCallback(
    (id: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'SEND_BACKWARD', id });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const bringToFront = useCallback(
    (id: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'BRING_TO_FRONT', id });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const sendToBack = useCallback(
    (id: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'SEND_TO_BACK', id });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // Lock / hide
  // ---------------------------------------------------------------------------

  const lockObject = useCallback(
    (id: string, locked: boolean) => {
      dispatch({ type: 'LOCK_OBJECT', id, locked });
    },
    []
  );

  const hideObject = useCallback(
    (id: string, hidden: boolean) => {
      dispatch({ type: 'HIDE_OBJECT', id, hidden });
    },
    []
  );

  // ---------------------------------------------------------------------------
  // Connections
  // ---------------------------------------------------------------------------

  const addConnection = useCallback(
    (conn: Omit<CanvasConnection, 'id'>): string => {
      pushHistory(reducerState.objects, reducerState.connections);
      const id = genId();
      const newConn: CanvasConnection = { ...conn, id };
      dispatch({ type: 'ADD_CONNECTION', conn: newConn });
      return id;
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const updateConnection = useCallback(
    (id: string, updates: Partial<CanvasConnection>, options?: { recordHistory?: boolean }) => {
      if (options?.recordHistory !== false) {
        pushHistory(reducerState.objects, reducerState.connections);
      }
      dispatch({ type: 'UPDATE_CONNECTION', id, updates });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const deleteConnection = useCallback(
    (id: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'DELETE_CONNECTION', id });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // Viewport
  // ---------------------------------------------------------------------------

  const setViewport = useCallback(
    (xOrViewport: number | { x: number; y: number; zoom: number }, y?: number, zoom?: number) => {
      if (typeof xOrViewport === 'object') {
        setViewportState({
          x: xOrViewport.x,
          y: xOrViewport.y,
          zoom: clampZoom(xOrViewport.zoom),
        });
      } else {
        setViewportState({ x: xOrViewport, y: y ?? 0, zoom: clampZoom(zoom ?? 1) });
      }
    },
    []
  );

  const panBy = useCallback((dx: number, dy: number) => {
    setViewportState((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
  }, []);

  const zoomTo = useCallback(
    (zoom: number, cx?: number, cy?: number) => {
      const newZoom = clampZoom(zoom);
      setViewportState((prev) => {
        if (cx !== undefined && cy !== undefined) {
          // Zoom around the canvas point (cx, cy) — keep that point fixed on screen.
          const screenX = (cx - prev.x) * prev.zoom;
          const screenY = (cy - prev.y) * prev.zoom;
          const newX = cx - screenX / newZoom;
          const newY = cy - screenY / newZoom;
          return { x: newX, y: newY, zoom: newZoom };
        }
        return { ...prev, zoom: newZoom };
      });
    },
    []
  );

  const zoomIn = useCallback(() => {
    setViewportState((prev) => ({ ...prev, zoom: clampZoom(prev.zoom + ZOOM_STEP) }));
  }, []);

  const zoomOut = useCallback(() => {
    setViewportState((prev) => ({ ...prev, zoom: clampZoom(prev.zoom - ZOOM_STEP) }));
  }, []);

  const zoomToFit = useCallback(
    (canvasWidth: number, canvasHeight: number) => {
      const objs = reducerState.objects;
      if (objs.length === 0) {
        setViewportState({ x: 0, y: 0, zoom: 1 });
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const obj of objs) {
        minX = Math.min(minX, obj.x);
        minY = Math.min(minY, obj.y);
        maxX = Math.max(maxX, obj.x + obj.width);
        maxY = Math.max(maxY, obj.y + obj.height);
      }

      const bbW = maxX - minX;
      const bbH = maxY - minY;
      const padding = 80;

      const zoomX = canvasWidth / (bbW + padding);
      const zoomY = canvasHeight / (bbH + padding);
      const zoom = clampZoom(Math.min(zoomX, zoomY, 2));

      // Center the bounding box
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;
      const x = canvasWidth / 2 / zoom - centerX;
      const y = canvasHeight / 2 / zoom - centerY;

      setViewportState({ x, y, zoom });
    },
    [reducerState.objects]
  );

  // ---------------------------------------------------------------------------
  // Grid / snap
  // ---------------------------------------------------------------------------

  const setGrid = useCallback((enabled: boolean, size?: number) => {
    setGridState((prev) => ({ enabled, size: size !== undefined ? size : prev.size }));
  }, []);

  const setSnapToGridState2 = useCallback((snap: boolean) => {
    setSnapToGridState(snap);
  }, []);

  const snapPoint = useCallback(
    (x: number, y: number): { x: number; y: number } => {
      if (!snapToGrid) return { x, y };
      const s = grid.size;
      return {
        x: Math.round(x / s) * s,
        y: Math.round(y / s) * s,
      };
    },
    [snapToGrid, grid.size]
  );

  // ---------------------------------------------------------------------------
  // History
  // ---------------------------------------------------------------------------

  const undo = useCallback(() => {
    if (historyRef.current.length === 0) return;
    const snapshot = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    futureRef.current = [
      { objects: reducerState.objects, connections: reducerState.connections },
      ...futureRef.current,
    ];
    dispatch({ type: 'REPLACE_STATE', objects: snapshot.objects, connections: snapshot.connections });
  }, [reducerState.objects, reducerState.connections]);

  const redo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const snapshot = futureRef.current[0];
    futureRef.current = futureRef.current.slice(1);
    historyRef.current = [
      ...historyRef.current,
      { objects: reducerState.objects, connections: reducerState.connections },
    ];
    dispatch({ type: 'REPLACE_STATE', objects: snapshot.objects, connections: snapshot.connections });
  }, [reducerState.objects, reducerState.connections]);

  // ---------------------------------------------------------------------------
  // Coordinate conversion
  // ---------------------------------------------------------------------------

  /**
   * Converts a screen-space coordinate (e.g. mouse position) to canvas-space.
   * Canvas-space is: screen = (canvas + viewport.x) * viewport.zoom
   * => canvas = screen / zoom - viewport.x
   */
  const screenToCanvas = useCallback(
    (sx: number, sy: number): { x: number; y: number } => {
      return {
        x: sx / viewport.zoom - viewport.x,
        y: sy / viewport.zoom - viewport.y,
      };
    },
    [viewport]
  );

  const canvasToScreen = useCallback(
    (cx: number, cy: number): { x: number; y: number } => {
      return {
        x: (cx + viewport.x) * viewport.zoom,
        y: (cy + viewport.y) * viewport.zoom,
      };
    },
    [viewport]
  );

  // ---------------------------------------------------------------------------
  // Geometry helpers
  // ---------------------------------------------------------------------------

  const getObjectAnchorPoint = useCallback(
    (obj: CanvasObject, anchor: AnchorPoint): { x: number; y: number } => {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;

      switch (anchor) {
        case 'top':
          return { x: cx, y: obj.y };
        case 'right':
          return { x: obj.x + obj.width, y: cy };
        case 'bottom':
          return { x: cx, y: obj.y + obj.height };
        case 'left':
          return { x: obj.x, y: cy };
        case 'center':
          return { x: cx, y: cy };
        default:
          return { x: cx, y: cy };
      }
    },
    []
  );

  /**
   * Returns the unit direction vector for an anchor so we can offset bezier
   * control points in the natural outward direction of the anchor.
   */
  function anchorDirection(anchor: AnchorPoint): { dx: number; dy: number } {
    switch (anchor) {
      case 'top':
        return { dx: 0, dy: -1 };
      case 'right':
        return { dx: 1, dy: 0 };
      case 'bottom':
        return { dx: 0, dy: 1 };
      case 'left':
        return { dx: -1, dy: 0 };
      case 'center':
        return { dx: 0, dy: 0 };
    }
  }

  const getConnectionPath = useCallback(
    (conn: CanvasConnection): string => {
      const sourceObj = reducerState.objects.find((o) => o.id === conn.sourceObjectId);
      const targetObj = reducerState.objects.find((o) => o.id === conn.targetObjectId);

      if (!sourceObj || !targetObj) return '';

      const p1 = getObjectAnchorPoint(sourceObj, conn.sourceAnchor);
      const p2 = getObjectAnchorPoint(targetObj, conn.targetAnchor);

      const x1 = p1.x;
      const y1 = p1.y;
      const x2 = p2.x;
      const y2 = p2.y;

      switch (conn.connectorType) {
        case 'straight': {
          return `M ${x1} ${y1} L ${x2} ${y2}`;
        }

        case 'curved': {
          // Quadratic bezier with a midpoint offset perpendicular to the line
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          // Perpendicular unit vector
          const px = -dy / len;
          const py = dx / len;
          // Offset by 20% of the length
          const offset = len * 0.2;
          const qx = mx + px * offset;
          const qy = my + py * offset;
          return `M ${x1} ${y1} Q ${qx} ${qy} ${x2} ${y2}`;
        }

        case 'elbow': {
          // Orthogonal (L-shaped / step) routing
          // Prefer routing via horizontal then vertical if that doesn't go backwards.
          const dx = x2 - x1;
          const dy = y2 - y1;

          const srcDir = anchorDirection(conn.sourceAnchor);
          const tgtDir = anchorDirection(conn.targetAnchor);

          // Extend out of each anchor by a minimum stub distance
          const stub = Math.max(20, Math.abs(dx) * 0.25, Math.abs(dy) * 0.25);
          const ex1 = x1 + srcDir.dx * stub;
          const ey1 = y1 + srcDir.dy * stub;
          const ex2 = x2 + tgtDir.dx * stub;
          const ey2 = y2 + tgtDir.dy * stub;

          // Route the elbow between the two extended points
          let midX: number;
          let midY: number;

          if (Math.abs(srcDir.dx) === 1) {
            // Source exits horizontally → meet in the middle horizontally
            midX = (ex1 + ex2) / 2;
            midY = ey1;
            return (
              `M ${x1} ${y1} ` +
              `L ${ex1} ${ey1} ` +
              `L ${midX} ${ey1} ` +
              `L ${midX} ${ey2} ` +
              `L ${ex2} ${ey2} ` +
              `L ${x2} ${y2}`
            );
          } else if (Math.abs(srcDir.dy) === 1) {
            // Source exits vertically → meet in the middle vertically
            midX = ex1;
            midY = (ey1 + ey2) / 2;
            return (
              `M ${x1} ${y1} ` +
              `L ${ex1} ${ey1} ` +
              `L ${ex1} ${midY} ` +
              `L ${ex2} ${midY} ` +
              `L ${ex2} ${ey2} ` +
              `L ${x2} ${y2}`
            );
          } else {
            // Center-to-center fallback: simple L-shape via midX
            midX = x1 + dx / 2;
            midY = y1;
            return `M ${x1} ${y1} L ${midX} ${midY} L ${midX} ${y2} L ${x2} ${y2}`;
          }
        }

        case 'bezier': {
          // Cubic bezier with control points in the anchor outward direction
          const srcDir = anchorDirection(conn.sourceAnchor);
          const tgtDir = anchorDirection(conn.targetAnchor);

          const dist = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
          const offset = Math.max(50, dist * 0.4);

          const cx1 = x1 + srcDir.dx * offset;
          const cy1 = y1 + srcDir.dy * offset;
          const cx2 = x2 + tgtDir.dx * offset;
          const cy2 = y2 + tgtDir.dy * offset;

          return `M ${x1} ${y1} C ${cx1} ${cy1} ${cx2} ${cy2} ${x2} ${y2}`;
        }

        default:
          return `M ${x1} ${y1} L ${x2} ${y2}`;
      }
    },
    [reducerState.objects, getObjectAnchorPoint]
  );

  // ---------------------------------------------------------------------------
  // Bulk setters
  // ---------------------------------------------------------------------------

  const setObjects = useCallback(
    (objects: CanvasObject[]) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'SET_OBJECTS', objects });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  const setConnections = useCallback(
    (connections: CanvasConnection[]) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'SET_CONNECTIONS', connections });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // Group / frame
  // ---------------------------------------------------------------------------

  const groupSelected = useCallback((): string => {
    const selectedSet = new Set(reducerState.selectedIds);
    const members = reducerState.objects.filter((o) => selectedSet.has(o.id));
    if (members.length < 1) return '';

    pushHistory(reducerState.objects, reducerState.connections);

    // Compute bounding box of all members
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const obj of members) {
      minX = Math.min(minX, obj.x);
      minY = Math.min(minY, obj.y);
      maxX = Math.max(maxX, obj.x + obj.width);
      maxY = Math.max(maxY, obj.y + obj.height);
    }

    const padding = 16;
    const now = Date.now();
    const frameId = genId();
    const frame: CanvasObject = {
      id: frameId,
      type: 'frame',
      x: minX - padding,
      y: minY - padding,
      width: maxX - minX + padding * 2,
      height: maxY - minY + padding * 2,
      rotation: 0,
      zIndex: Math.min(...members.map((o) => o.zIndex)) - 1,
      locked: false,
      hidden: false,
      style: {
        fill: 'transparent',
        stroke: '#6366f1',
        strokeWidth: 2,
        strokeDash: 'dashed',
      },
      frameId: null,
      createdAt: now,
      updatedAt: now,
    };

    dispatch({
      type: 'GROUP_SELECTED',
      frame,
      memberIds: members.map((o) => o.id),
    });

    return frameId;
  }, [reducerState.selectedIds, reducerState.objects, reducerState.connections, pushHistory]);

  const ungroupFrame = useCallback(
    (frameId: string) => {
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'UNGROUP_FRAME', frameId });
    },
    [reducerState.objects, reducerState.connections, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // Align / distribute
  // ---------------------------------------------------------------------------

  const alignSelected = useCallback(
    (alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => {
      const selectedSet = new Set(reducerState.selectedIds);
      const targets = reducerState.objects.filter((o) => selectedSet.has(o.id) && !o.locked);
      if (targets.length < 2) return;
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'ALIGN_SELECTED', alignment });
    },
    [reducerState.selectedIds, reducerState.objects, reducerState.connections, pushHistory]
  );

  const distributeSelected = useCallback(
    (direction: 'horizontal' | 'vertical') => {
      const selectedSet = new Set(reducerState.selectedIds);
      const targets = reducerState.objects.filter((o) => selectedSet.has(o.id) && !o.locked);
      if (targets.length < 3) return;
      pushHistory(reducerState.objects, reducerState.connections);
      dispatch({ type: 'DISTRIBUTE_SELECTED', direction });
    },
    [reducerState.selectedIds, reducerState.objects, reducerState.connections, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // Assemble state and API
  // ---------------------------------------------------------------------------

  const state: CanvasEngineState = {
    objects: reducerState.objects,
    connections: reducerState.connections,
    selectedIds: reducerState.selectedIds,
    activeTool,
    viewport,
    grid,
    snapToGrid,
    isDragging: reducerState.isDragging,
    isConnecting: reducerState.isConnecting,
  };

  return {
    state,

    setActiveTool,

    addObject,
    updateObject,
    deleteObject,
    deleteSelected,

    selectObject,
    selectObjects,
    selectAll,
    clearSelection,
    selectNone,

    moveObject,
    moveSelected,

    duplicateObject,
    duplicateSelected,

    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,

    lockObject,
    hideObject,

    addConnection,
    updateConnection,
    deleteConnection,

    setViewport,
    panBy,
    zoomTo,
    zoomIn,
    zoomOut,
    zoomToFit,

    setGrid,
    setSnapToGrid: setSnapToGridState2,
    snapPoint,

    undo,
    redo,
    canUndo: historyRef.current.length > 0,
    canRedo: futureRef.current.length > 0,

    screenToCanvas,
    canvasToScreen,

    getObjectAnchorPoint,
    getConnectionPath,

    setObjects,
    setConnections,

    groupSelected,
    ungroupFrame,

    alignSelected,
    distributeSelected,
  };
}
