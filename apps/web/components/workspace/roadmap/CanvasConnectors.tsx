'use client';

import React, { useCallback, useRef, useState } from 'react';
import type { CanvasConnection, CanvasObject, AnchorPoint, ArrowType } from './useCanvasEngine';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CanvasConnectorsProps {
  connections: CanvasConnection[];
  objects: CanvasObject[];
  selectedIds: string[];
  zoom: number;
  /** Connection being drawn but not yet committed. */
  draftConnection?: {
    fromObjectId: string;
    fromAnchor: AnchorPoint;
    toX: number; // canvas coords
    toY: number;
  } | null;
  onConnectionClick?: (conn: CanvasConnection) => void;
  onConnectionDoubleClick?: (conn: CanvasConnection) => void;
  onLabelClick?: (conn: CanvasConnection) => void;
}

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

interface Point {
  x: number;
  y: number;
}

interface HoverAnchor {
  x: number;
  y: number;
  objectId: string;
  anchor: AnchorPoint;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/**
 * Returns the absolute canvas-space coordinates of a named anchor point on
 * a canvas object.
 */
function getAnchorPoint(obj: CanvasObject, anchor: AnchorPoint): Point {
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
}

/**
 * Derive a bezier control-point offset direction from the anchor side.
 * Returns a delta {dx, dy} to add to the anchor point.
 */
function getBezierControlOffset(
  anchor: AnchorPoint,
  from: Point,
  to: Point,
): { dx: number; dy: number } {
  const EXTENT = 80;
  switch (anchor) {
    case 'top':
      return { dx: 0, dy: -EXTENT };
    case 'bottom':
      return { dx: 0, dy: EXTENT };
    case 'left':
      return { dx: -EXTENT, dy: 0 };
    case 'right':
      return { dx: EXTENT, dy: 0 };
    case 'center': {
      // Extend halfway toward target
      const dist = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const scale = EXTENT / dist;
      return {
        dx: (to.x - from.x) * scale,
        dy: (to.y - from.y) * scale,
      };
    }
    default:
      return { dx: 0, dy: 0 };
  }
}

/**
 * Builds the SVG `d` attribute string for a given connector type.
 */
function buildPath(
  connectorType: CanvasConnection['connectorType'],
  src: Point,
  dst: Point,
  srcAnchor: AnchorPoint,
  dstAnchor: AnchorPoint,
): string {
  const { x: x1, y: y1 } = src;
  const { x: x2, y: y2 } = dst;

  switch (connectorType) {
    case 'straight': {
      return `M ${x1} ${y1} L ${x2} ${y2}`;
    }

    case 'curved': {
      // Quadratic bezier: control point is midpoint + perpendicular offset
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      // Perpendicular direction
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const OFFSET = 60;
      const px = (-dy / len) * OFFSET;
      const py = (dx / len) * OFFSET;
      return `M ${x1} ${y1} Q ${mx + px} ${my + py} ${x2} ${y2}`;
    }

    case 'elbow': {
      // Orthogonal routing. Use horizontal mid-routing when anchors are left/right,
      // otherwise vertical mid-routing.
      const hAnchor =
        srcAnchor === 'left' ||
        srcAnchor === 'right' ||
        dstAnchor === 'left' ||
        dstAnchor === 'right';

      if (hAnchor && srcAnchor !== dstAnchor) {
        // Route horizontally: go half-way on X first
        const midX = (x1 + x2) / 2;
        return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
      }

      // Default: vertical mid-routing
      const midY = (y1 + y2) / 2;
      return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
    }

    case 'bezier': {
      const srcOff = getBezierControlOffset(srcAnchor, src, dst);
      const dstOff = getBezierControlOffset(dstAnchor, dst, src);
      const cx1 = x1 + srcOff.dx;
      const cy1 = y1 + srcOff.dy;
      const cx2 = x2 + dstOff.dx;
      const cy2 = y2 + dstOff.dy;
      return `M ${x1} ${y1} C ${cx1} ${cy1} ${cx2} ${cy2} ${x2} ${y2}`;
    }

    default: {
      return `M ${x1} ${y1} L ${x2} ${y2}`;
    }
  }
}

/**
 * Approximate the midpoint along a path string for label placement.
 * For all our path types we can compute a clean analytic midpoint.
 */
function getPathMidpoint(
  connectorType: CanvasConnection['connectorType'],
  src: Point,
  dst: Point,
  srcAnchor: AnchorPoint,
  dstAnchor: AnchorPoint,
): Point {
  const { x: x1, y: y1 } = src;
  const { x: x2, y: y2 } = dst;

  switch (connectorType) {
    case 'straight': {
      return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
    }

    case 'curved': {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const OFFSET = 60;
      const px = (-dy / len) * OFFSET;
      const py = (dx / len) * OFFSET;
      // Quadratic bezier at t=0.5: 0.25*P0 + 0.5*CP + 0.25*P2
      const cpx = mx + px;
      const cpy = my + py;
      return {
        x: 0.25 * x1 + 0.5 * cpx + 0.25 * x2,
        y: 0.25 * y1 + 0.5 * cpy + 0.25 * y2,
      };
    }

    case 'elbow': {
      // Midpoint of the longest segment
      const hAnchor =
        srcAnchor === 'left' ||
        srcAnchor === 'right' ||
        dstAnchor === 'left' ||
        dstAnchor === 'right';

      if (hAnchor && srcAnchor !== dstAnchor) {
        const midX = (x1 + x2) / 2;
        return { x: midX, y: (y1 + y2) / 2 };
      }
      const midY = (y1 + y2) / 2;
      return { x: (x1 + x2) / 2, y: midY };
    }

    case 'bezier': {
      const srcOff = getBezierControlOffset(srcAnchor, src, dst);
      const dstOff = getBezierControlOffset(dstAnchor, dst, src);
      const cx1 = x1 + srcOff.dx;
      const cy1 = y1 + srcOff.dy;
      const cx2 = x2 + dstOff.dx;
      const cy2 = y2 + dstOff.dy;
      // Cubic bezier at t=0.5
      const t = 0.5;
      const mt = 1 - t;
      return {
        x: mt * mt * mt * x1 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x2,
        y: mt * mt * mt * y1 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y2,
      };
    }

    default:
      return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  }
}

// ---------------------------------------------------------------------------
// Stroke-dash helper
// ---------------------------------------------------------------------------

function strokeDashArray(dash: CanvasConnection['style']['strokeDash']): string | undefined {
  switch (dash) {
    case 'dashed':
      return '8 4';
    case 'dotted':
      return '2 4';
    case 'solid':
    default:
      return undefined;
  }
}

// ---------------------------------------------------------------------------
// Marker ID generation
// ---------------------------------------------------------------------------

/**
 * Produces a stable SVG marker id string for a given arrow type + colour.
 * The colour is sanitized so that '#' doesn't appear in the id attribute.
 */
function markerId(type: ArrowType, color: string): string {
  const safeColor = color.replace('#', '').replace(/[^a-zA-Z0-9]/g, '_');
  return `klyro-marker-${type}-${safeColor}`;
}

// ---------------------------------------------------------------------------
// Defs: arrowhead / marker definitions
// ---------------------------------------------------------------------------

interface MarkerSpec {
  type: ArrowType;
  color: string;
}

function buildMarkerDefs(specs: MarkerSpec[]): React.ReactNode {
  // Deduplicate by (type, color)
  const seen = new Set<string>();
  const unique: MarkerSpec[] = [];
  for (const s of specs) {
    const key = `${s.type}|${s.color}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(s);
    }
  }

  return unique.map(({ type, color }) => {
    const id = markerId(type, color);

    if (type === 'arrow') {
      return (
        <marker
          key={id}
          id={id}
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill={color} />
        </marker>
      );
    }

    if (type === 'circle') {
      return (
        <marker
          key={id}
          id={id}
          markerWidth="8"
          markerHeight="8"
          refX="4"
          refY="4"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <circle cx="4" cy="4" r="3" fill={color} />
        </marker>
      );
    }

    if (type === 'diamond') {
      return (
        <marker
          key={id}
          id={id}
          markerWidth="10"
          markerHeight="10"
          refX="5"
          refY="5"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <polygon points="5 0, 10 5, 5 10, 0 5" fill={color} />
        </marker>
      );
    }

    // type === 'none' — render nothing; we still emit an empty marker so that
    // referencing it is safe (the browser will render nothing).
    return (
      <marker
        key={id}
        id={id}
        markerWidth="0"
        markerHeight="0"
        refX="0"
        refY="0"
        orient="auto"
      />
    );
  });
}

// ---------------------------------------------------------------------------
// Per-connection rendered group
// ---------------------------------------------------------------------------

interface ConnectionGroupProps {
  conn: CanvasConnection;
  src: Point;
  dst: Point;
  pathD: string;
  midpoint: Point;
  isSelected: boolean;
  strokeColor: string;
  strokeWidth: number;
  dashArray: string | undefined;
  startMarkerId: string | undefined;
  endMarkerId: string | undefined;
  onConnectionClick?: (conn: CanvasConnection) => void;
  onConnectionDoubleClick?: (conn: CanvasConnection) => void;
  onLabelClick?: (conn: CanvasConnection) => void;
}

export const SEMANTIC_CONNECTOR_CONFIG: Record<string, { label: string; stroke: string; bg: string; border: string; text: string; dash?: string }> = {
  blocks: { label: 'BLOCKS', stroke: '#EF4444', bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C', dash: '6 4' },
  depends_on: { label: 'DEPENDS ON', stroke: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A', text: '#B45309', dash: '6 4' },
  requires: { label: 'REQUIRES', stroke: '#8B5CF6', bg: '#FAF5FF', border: '#E9D5FF', text: '#6B21A8', dash: '6 4' },
  related_to: { label: 'RELATED TO', stroke: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8', dash: '4 4' },
  leads_to: { label: 'LEADS TO', stroke: '#10B981', bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D' },
  precedes: { label: 'PRECEDES', stroke: '#64748B', bg: '#F8FAFC', border: '#CBD5E1', text: '#475569' },
  follows: { label: 'FOLLOWS', stroke: '#64748B', bg: '#F8FAFC', border: '#CBD5E1', text: '#475569' },
};

const ConnectionGroup = React.memo(function ConnectionGroup({
  conn,
  pathD,
  midpoint,
  isSelected,
  strokeColor,
  strokeWidth,
  dashArray,
  startMarkerId,
  endMarkerId,
  onConnectionClick,
  onConnectionDoubleClick,
  onLabelClick,
}: ConnectionGroupProps) {
  const semCfg = conn.semanticType ? SEMANTIC_CONNECTOR_CONFIG[conn.semanticType] : undefined;
  const hasCustomLabel = Boolean(conn.label?.trim());
  const hasLabel = hasCustomLabel || Boolean(semCfg);

  const labelText = hasCustomLabel
    ? conn.label!
    : (semCfg?.label ?? (conn.semanticType ? conn.semanticType.replace(/_/g, ' ').toUpperCase() : ''));

  // Approximate label text metrics for background rect
  const FONT_SIZE = semCfg && !hasCustomLabel ? 9 : 11;
  const estimatedWidth = Math.max(26, labelText.length * (FONT_SIZE * 0.6) + (semCfg ? 14 : 12));
  const rectHeight = FONT_SIZE + 8;
  const rectX = midpoint.x - estimatedWidth / 2;
  const rectY = midpoint.y - rectHeight / 2;

  const badgeBg = semCfg ? semCfg.bg : '#FFFFFF';
  const badgeStroke = semCfg ? semCfg.border : '#E2E8F0';
  const badgeTextColor = semCfg ? semCfg.text : '#334155';

  return (
    <g>
      {/* Visible path */}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerStart={startMarkerId ? `url(#${startMarkerId})` : undefined}
        markerEnd={endMarkerId ? `url(#${endMarkerId})` : undefined}
        style={{ pointerEvents: 'none' }}
      />

      {/* Selection highlight glow (rendered behind label) */}
      {isSelected && (
        <path
          d={pathD}
          fill="none"
          stroke="#93C5FD"
          strokeWidth={strokeWidth + 4}
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ pointerEvents: 'none', opacity: 0.45 }}
        />
      )}

      {/* Wide invisible hit area for easier clicking */}
      <path
        d={pathD}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
        onClick={onConnectionClick ? () => onConnectionClick(conn) : undefined}
        onDoubleClick={onConnectionDoubleClick ? () => onConnectionDoubleClick(conn) : undefined}
      />

      {/* Label / Semantic badge */}
      {hasLabel && (
        <g
          style={{ cursor: onLabelClick ? 'pointer' : 'default', pointerEvents: 'all' }}
          onClick={onLabelClick ? () => onLabelClick(conn) : undefined}
        >
          {/* Background rect */}
          <rect
            x={rectX}
            y={rectY}
            width={estimatedWidth}
            height={rectHeight}
            rx={5}
            ry={5}
            fill={badgeBg}
            stroke={badgeStroke}
            strokeWidth={1}
            style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.06))' }}
          />
          {/* Label text */}
          <text
            x={midpoint.x}
            y={midpoint.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={FONT_SIZE}
            fontFamily="inherit"
            fill={badgeTextColor}
            fontWeight={semCfg ? 700 : 500}
            letterSpacing={semCfg ? '0.04em' : 'normal'}
            style={{ userSelect: 'none', pointerEvents: 'none' }}
          >
            {labelText}
          </text>
        </g>
      )}
    </g>
  );
});

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function CanvasConnectors({
  connections,
  objects,
  selectedIds,
  zoom,
  draftConnection,
  onConnectionClick,
  onConnectionDoubleClick,
  onLabelClick,
}: CanvasConnectorsProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Hover-proximity state: shows a small circle when the cursor is within
  // 12px (canvas-space) of any anchor point across all objects.
  const [hoveredAnchor, setHoveredAnchor] = useState<HoverAnchor | null>(null);

  // Build an index of objects by id for O(1) lookup
  const objMap = useRef<Map<string, CanvasObject>>(new Map());
  objMap.current = new Map(objects.map((o) => [o.id, o]));

  // ---------------------------------------------------------------------------
  // Collect all anchor points for hover-hint detection
  // ---------------------------------------------------------------------------
  const allAnchors = useCallback((): HoverAnchor[] => {
    const ANCHORS: AnchorPoint[] = ['top', 'right', 'bottom', 'left'];
    const result: HoverAnchor[] = [];
    for (const obj of objects) {
      for (const anchor of ANCHORS) {
        const pt = getAnchorPoint(obj, anchor);
        result.push({ ...pt, objectId: obj.id, anchor });
      }
    }
    return result;
  }, [objects]);

  // ---------------------------------------------------------------------------
  // Mouse move handler on SVG — hover hint detection
  // ---------------------------------------------------------------------------
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;

      const rect = svg.getBoundingClientRect();
      // Convert screen px → canvas px (account for zoom applied to parent transform)
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      // Canvas coords: the SVG covers the canvas at 1:1 in canvas space because
      // the parent applies the zoom transform. So no extra division needed.
      const canvasX = screenX / zoom;
      const canvasY = screenY / zoom;

      const RADIUS = 12; // canvas-space pixels
      const anchors = allAnchors();
      let closest: HoverAnchor | null = null;
      let minDist = Infinity;

      for (const anchor of anchors) {
        const dist = Math.hypot(anchor.x - canvasX, anchor.y - canvasY);
        if (dist < RADIUS && dist < minDist) {
          minDist = dist;
          closest = anchor;
        }
      }

      setHoveredAnchor(closest);
    },
    [allAnchors, zoom],
  );

  const handleMouseLeave = useCallback(() => {
    setHoveredAnchor(null);
  }, []);

  // ---------------------------------------------------------------------------
  // Collect marker specs needed from all connections
  // ---------------------------------------------------------------------------
  const markerSpecs: MarkerSpec[] = [];

  for (const conn of connections) {
    const isSelected = selectedIds.includes(conn.id);
    const sem = conn.semanticType ? SEMANTIC_CONNECTOR_CONFIG[conn.semanticType] : undefined;
    const color = isSelected ? '#2563EB' : conn.style?.stroke ?? sem?.stroke ?? '#64748b';
    const effectiveEndArrow = conn.endArrow && conn.endArrow !== 'none' ? conn.endArrow : (sem ? 'arrow' : 'none');

    if (conn.startArrow && conn.startArrow !== 'none') {
      markerSpecs.push({ type: conn.startArrow, color });
    }
    if (effectiveEndArrow && effectiveEndArrow !== 'none') {
      markerSpecs.push({ type: effectiveEndArrow, color });
    }
  }

  // Draft connection marker
  if (draftConnection) {
    markerSpecs.push({ type: 'arrow', color: '#2563EB' });
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <svg
      ref={svgRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'visible',
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* ------------------------------------------------------------------ */}
      {/* Defs: all arrowhead markers */}
      {/* ------------------------------------------------------------------ */}
      <defs>{buildMarkerDefs(markerSpecs)}</defs>

      {/* ------------------------------------------------------------------ */}
      {/* Committed connections */}
      {/* ------------------------------------------------------------------ */}
      {Array.from(new Map(connections.map((c, i) => [c.id || `conn-${i}`, c])).values()).map((conn, idx) => {
        const srcObj = objMap.current.get(conn.sourceObjectId);
        const dstObj = objMap.current.get(conn.targetObjectId);

        // Skip connections whose endpoints no longer exist
        if (!srcObj || !dstObj) return null;

        const src = getAnchorPoint(srcObj, conn.sourceAnchor);
        const dst = getAnchorPoint(dstObj, conn.targetAnchor);

        const pathD = buildPath(conn.connectorType, src, dst, conn.sourceAnchor, conn.targetAnchor);
        const midpoint = getPathMidpoint(conn.connectorType, src, dst, conn.sourceAnchor, conn.targetAnchor);

        const isSelected = selectedIds.includes(conn.id);
        const sem = conn.semanticType ? SEMANTIC_CONNECTOR_CONFIG[conn.semanticType] : undefined;

        const strokeColor = isSelected ? '#2563EB' : conn.style?.stroke ?? sem?.stroke ?? '#64748b';
        const strokeWidth = isSelected ? 2.5 : conn.style?.strokeWidth ?? (sem ? 2 : 1.5);
        const dashArray = conn.style?.strokeDash
          ? strokeDashArray(conn.style.strokeDash)
          : sem?.dash ?? undefined;

        const effectiveEndArrow = conn.endArrow && conn.endArrow !== 'none' ? conn.endArrow : (sem ? 'arrow' : 'none');

        const startMarkerId =
          conn.startArrow && conn.startArrow !== 'none'
            ? markerId(conn.startArrow, strokeColor)
            : undefined;
        const endMarkerId =
          effectiveEndArrow && effectiveEndArrow !== 'none'
            ? markerId(effectiveEndArrow, strokeColor)
            : undefined;

        return (
          <ConnectionGroup
            key={`conn-${conn.id || idx}-${idx}`}
            conn={conn}
            src={src}
            dst={dst}
            pathD={pathD}
            midpoint={midpoint}
            isSelected={isSelected}
            strokeColor={strokeColor}
            strokeWidth={strokeWidth}
            dashArray={dashArray}
            startMarkerId={startMarkerId}
            endMarkerId={endMarkerId}
            onConnectionClick={onConnectionClick}
            onConnectionDoubleClick={onConnectionDoubleClick}
            onLabelClick={onLabelClick}
          />
        );
      })}

      {/* ------------------------------------------------------------------ */}
      {/* Draft / in-progress connection being drawn */}
      {/* ------------------------------------------------------------------ */}
      {draftConnection && (() => {
        const srcObj = objMap.current.get(draftConnection.fromObjectId);
        if (!srcObj) return null;

        const src = getAnchorPoint(srcObj, draftConnection.fromAnchor);
        const dst: Point = { x: draftConnection.toX, y: draftConnection.toY };

        const draftD = `M ${src.x} ${src.y} L ${dst.x} ${dst.y}`;
        const draftEndMarkerId = markerId('arrow', '#2563EB');

        return (
          <g>
            {/* Animated dashed line */}
            <path
              d={draftD}
              fill="none"
              stroke="#2563EB"
              strokeWidth={1.75}
              strokeDasharray="6 4"
              strokeLinecap="round"
              markerEnd={`url(#${draftEndMarkerId})`}
              style={{ pointerEvents: 'none', opacity: 0.85 }}
            >
              <animate
                attributeName="strokeDashoffset"
                from="0"
                to="-20"
                dur="0.5s"
                repeatCount="indefinite"
              />
            </path>
            {/* Origin anchor circle */}
            <circle
              cx={src.x}
              cy={src.y}
              r={5}
              fill="#2563EB"
              stroke="white"
              strokeWidth={1.5}
              style={{ pointerEvents: 'none' }}
            />
          </g>
        );
      })()}

      {/* ------------------------------------------------------------------ */}
      {/* Anchor hover indicator */}
      {/* ------------------------------------------------------------------ */}
      {hoveredAnchor && (
        <g style={{ pointerEvents: 'none' }}>
          {/* Outer ring */}
          <circle
            cx={hoveredAnchor.x}
            cy={hoveredAnchor.y}
            r={8}
            fill="white"
            stroke="#2563EB"
            strokeWidth={1.5}
            opacity={0.9}
          />
          {/* Inner dot */}
          <circle
            cx={hoveredAnchor.x}
            cy={hoveredAnchor.y}
            r={3}
            fill="#2563EB"
            opacity={0.9}
          />
        </g>
      )}
    </svg>
  );
}
