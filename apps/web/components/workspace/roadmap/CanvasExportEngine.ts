import type { CanvasObject, CanvasConnection } from './useCanvasEngine';

export interface CanvasExportOptions {
  title: string;
  projectName?: string;
  background?: string;
  scale?: number; // 1, 2, or 3 (defaults to 2 for sharp retina PNG)
}

function escapeXml(str: string | undefined | null): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'roadmap'
  );
}

function getObjectAnchorPoint(
  obj: CanvasObject,
  anchor?: string
): { x: number; y: number } {
  const x = obj.x;
  const y = obj.y;
  const w = obj.width;
  const h = obj.height;

  switch (anchor) {
    case 'top':
      return { x: x + w / 2, y };
    case 'bottom':
      return { x: x + w / 2, y: y + h };
    case 'left':
      return { x, y: y + h / 2 };
    case 'center':
      return { x: x + w / 2, y: y + h / 2 };
    case 'right':
    default:
      return { x: x + w, y: y + h / 2 };
  }
}

/**
 * Generate a complete, standalone, self-contained SVG string representing the canvas.
 */
export function generateCanvasSvg(
  objects: CanvasObject[],
  connections: CanvasConnection[],
  options: CanvasExportOptions
): string {
  if (objects.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><rect width="800" height="400" fill="#F8FAFC"/><text x="400" y="200" font-family="Inter,sans-serif" font-size="16" fill="#94A3B8" text-anchor="middle">Canvas is empty</text></svg>`;
  }

  // Calculate bounding box across all objects
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const objectMap = new Map<string, CanvasObject>();

  for (const obj of objects) {
    if (obj.hidden) continue;
    objectMap.set(obj.id, obj);
    const x = obj.x;
    const y = obj.y;
    const w = obj.width;
    const h = obj.height;

    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
  }

  // Margins
  const pad = 80;
  const topPad = 130; // space for header
  const boundedMinX = Number.isFinite(minX) ? minX - pad : 0;
  const boundedMinY = Number.isFinite(minY) ? minY - topPad : 0;
  const boundedMaxX = Number.isFinite(maxX) ? maxX + pad : 1200;
  const boundedMaxY = Number.isFinite(maxY) ? maxY + pad : 800;

  const width = Math.max(800, boundedMaxX - boundedMinX);
  const height = Math.max(600, boundedMaxY - boundedMinY);
  const bg = options.background ?? '#F8FAFC';

  // Render connections
  const renderedConnections = connections
    .map((conn) => {
      const src = objectMap.get(conn.sourceObjectId);
      const tgt = objectMap.get(conn.targetObjectId);
      if (!src || !tgt) return '';

      const p1 = getObjectAnchorPoint(src, conn.sourceAnchor);
      const p2 = getObjectAnchorPoint(tgt, conn.targetAnchor);

      const isBlocks = conn.semanticType === 'blocks';
      const strokeColor = isBlocks ? '#EF4444' : conn.style?.stroke ?? '#94A3B8';
      const strokeWidth = isBlocks ? 2.5 : conn.style?.strokeWidth ?? 1.5;
      const strokeDash =
        isBlocks || conn.style?.strokeDash === 'dashed'
          ? 'stroke-dasharray="6,4"'
          : '';

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const midX = p1.x + dx / 2;
      const midY = p1.y + dy / 2;

      let d = '';
      if (conn.connectorType === 'straight') {
        d = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
      } else if (conn.connectorType === 'elbow') {
        d = `M ${p1.x} ${p1.y} L ${midX} ${p1.y} L ${midX} ${p2.y} L ${p2.x} ${p2.y}`;
      } else {
        // curved bezier default
        d = `M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`;
      }

      const markerId = isBlocks ? 'url(#klyro-arrow-blocks)' : 'url(#klyro-arrow-default)';
      const labelText = conn.label || (isBlocks ? 'Blocks' : '');

      const labelEl = labelText
        ? `<g transform="translate(${midX}, ${midY})">
             <rect x="-30" y="-10" width="60" height="20" rx="5" fill="${isBlocks ? '#FEE2E2' : '#FFFFFF'}" stroke="${strokeColor}" stroke-width="1"/>
             <text x="0" y="3.5" font-family="Inter,system-ui,sans-serif" font-size="9" font-weight="700" fill="${isBlocks ? '#B91C1C' : '#475569'}" text-anchor="middle">${escapeXml(labelText)}</text>
           </g>`
        : '';

      return `<g class="klyro-connection">
        <path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" ${strokeDash} marker-end="${markerId}"/>
        ${labelEl}
      </g>`;
    })
    .join('\n');

  // Render objects
  const renderedObjects = objects
    .filter((o) => !o.hidden)
    .sort((a, b) => a.zIndex - b.zIndex)
    .map((obj) => {
      const x = obj.x;
      const y = obj.y;
      const w = obj.width;
      const h = obj.height;
      const title = escapeXml(obj.text || 'Untitled');
      const live = (obj.liveData ?? {}) as Record<string, any>;
      const fill = escapeXml(obj.style?.fill || '#FFFFFF');
      const stroke = escapeXml(obj.style?.stroke || '#E2E8F0');
      const radius = obj.style?.borderRadius ?? 12;

      // Milestone
      if (obj.type === 'milestone') {
        return `<g transform="translate(${x}, ${y})">
          <rect width="${w}" height="${h}" rx="8" fill="#1E293B" stroke="#334155" stroke-width="1.5" filter="url(#klyro-shadow)"/>
          <text x="18" y="${h / 2 + 5}" font-family="Inter,sans-serif" font-size="14" fill="#F59E0B">◆</text>
          <text x="38" y="${h / 2 + 5}" font-family="Inter,sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${title}</text>
        </g>`;
      }

      // Sticky note
      if (obj.type === 'sticky-note') {
        const noteFill = obj.style?.fill || '#FEF08A';
        return `<g transform="translate(${x}, ${y})">
          <rect width="${w}" height="${h}" rx="4" fill="${escapeXml(noteFill)}" stroke="#FACC15" stroke-width="1" filter="url(#klyro-shadow)"/>
          <text x="12" y="24" font-family="Inter,sans-serif" font-size="12" font-weight="500" fill="#713F12">${title}</text>
        </g>`;
      }

      // Text block
      if (obj.type === 'text') {
        return `<g transform="translate(${x}, ${y})">
          <text x="0" y="20" font-family="Inter,sans-serif" font-size="${obj.style?.fontSize ?? 14}" font-weight="${obj.style?.fontWeight ?? 600}" fill="${escapeXml(obj.style?.textColor ?? '#1E293B')}">${title}</text>
        </g>`;
      }

      // Shape kinds (diamond, circle, etc.)
      if (obj.type === 'shape') {
        if (obj.shapeKind === 'circle' || obj.shapeKind === 'ellipse') {
          return `<g transform="translate(${x}, ${y})">
            <ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${obj.style?.strokeWidth ?? 1.5}" filter="url(#klyro-shadow)"/>
            <text x="${w / 2}" y="${h / 2 + 5}" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="#1E293B" text-anchor="middle">${title}</text>
          </g>`;
        }
        if (obj.shapeKind === 'diamond' || obj.shapeKind === 'decision') {
          return `<g transform="translate(${x}, ${y})">
            <polygon points="${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${obj.style?.strokeWidth ?? 1.5}" filter="url(#klyro-shadow)"/>
            <text x="${w / 2}" y="${h / 2 + 5}" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="#1E293B" text-anchor="middle">${title}</text>
          </g>`;
        }
      }

      // Task card
      const taskKey = escapeXml(live.key || live.taskKey || '');
      const status = escapeXml(live.status || 'planned');
      const isBlocked = Boolean(live.isBlocked);
      const commentsCount = typeof live.commentsCount === 'number' ? live.commentsCount : 0;
      const assignee = escapeXml(live.assignee || live.assigneeName || '');
      const stripColor = isBlocked ? '#EF4444' : obj.style?.accentColor ?? '#2563EB';
      const borderColor = isBlocked ? '#FCA5A5' : stroke;

      const keyPill = taskKey
        ? `<text x="14" y="24" font-family="Inter,system-ui,sans-serif" font-size="10" font-weight="700" fill="#64748B">${taskKey}</text>`
        : '';

      const blockedBadge = isBlocked
        ? `<rect x="${w - 68}" y="10" width="58" height="18" rx="5" fill="#FEE2E2" stroke="#FECACA"/>
           <text x="${w - 39}" y="22.5" font-family="Inter,sans-serif" font-size="9" font-weight="700" fill="#DC2626" text-anchor="middle">Blocked</text>`
        : '';

      const commentBadge =
        commentsCount > 0
          ? `<rect x="${w - (isBlocked ? 108 : 46)}" y="10" width="36" height="18" rx="5" fill="#EEF2FF" stroke="#C7D2FE"/>
             <text x="${w - (isBlocked ? 90 : 28)}" y="22.5" font-family="Inter,sans-serif" font-size="9" font-weight="700" fill="#4F46E5" text-anchor="middle">💬 ${commentsCount}</text>`
          : '';

      const statusBadge = `<rect x="14" y="${h - 28}" width="65" height="18" rx="9" fill="#F1F5F9"/>
        <circle cx="21" cy="${h - 19}" r="3" fill="#2563EB"/>
        <text x="50" y="${h - 16}" font-family="Inter,sans-serif" font-size="9" font-weight="600" fill="#334155" text-anchor="middle">${status}</text>`;

      const assigneeLabel = assignee
        ? `<text x="${w - 14}" y="${h - 16}" font-family="Inter,sans-serif" font-size="10" fill="#64748B" text-anchor="end">${assignee}</text>`
        : '';

      return `<g transform="translate(${x}, ${y})">
        <rect width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${borderColor}" stroke-width="${isBlocked ? 2 : 1.5}" filter="url(#klyro-shadow)"/>
        <!-- Accent strip -->
        <rect x="0" y="0" width="4.5" height="${h}" rx="2" fill="${stripColor}"/>
        ${keyPill}
        ${commentBadge}
        ${blockedBadge}
        <text x="14" y="48" font-family="Inter,system-ui,sans-serif" font-size="13" font-weight="600" fill="#0F172A">${title}</text>
        ${statusBadge}
        ${assigneeLabel}
      </g>`;
    })
    .join('\n');

  const nowStr = new Date().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${boundedMinX} ${boundedMinY} ${width} ${height}">
  <defs>
    <filter id="klyro-shadow" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="3" stdDeviation="5" flood-opacity="0.08"/>
    </filter>
    <marker id="klyro-arrow-default" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#94A3B8"/>
    </marker>
    <marker id="klyro-arrow-blocks" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#EF4444"/>
    </marker>
  </defs>

  <!-- Background -->
  <rect x="${boundedMinX}" y="${boundedMinY}" width="${width}" height="${height}" fill="${bg}"/>

  <!-- Enterprise Header Bar -->
  <rect x="${boundedMinX}" y="${boundedMinY}" width="${width}" height="76" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>
  <circle cx="${boundedMinX + 42}" cy="${boundedMinY + 38}" r="16" fill="#EEF2FF"/>
  <text x="${boundedMinX + 42}" y="${boundedMinY + 44}" font-family="Inter,sans-serif" font-size="16" font-weight="800" fill="#4F46E5" text-anchor="middle">K</text>
  <text x="${boundedMinX + 72}" y="${boundedMinY + 33}" font-family="Inter,system-ui,sans-serif" font-size="18" font-weight="800" fill="#0F172A">${escapeXml(options.title || 'Roadmap')}</text>
  <text x="${boundedMinX + 72}" y="${boundedMinY + 53}" font-family="Inter,system-ui,sans-serif" font-size="11" fill="#64748B">
    ${options.projectName ? `${escapeXml(options.projectName)} · ` : ''}Exported ${nowStr} · ${objects.length} item${objects.length !== 1 ? 's' : ''} · ${connections.length} connection${connections.length !== 1 ? 's' : ''} · Powered by Klyro Enterprise
  </text>

  <!-- Connections layer -->
  <g id="klyro-connections">
    ${renderedConnections}
  </g>

  <!-- Objects layer -->
  <g id="klyro-objects">
    ${renderedObjects}
  </g>
</svg>`;
}

/**
 * Trigger client-side download of the roadmap canvas as an SVG vector file.
 */
export function exportCanvasAsSvg(
  objects: CanvasObject[],
  connections: CanvasConnection[],
  options: CanvasExportOptions
): void {
  const svg = generateCanvasSvg(objects, connections, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(options.title)}-roadmap.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Trigger client-side raster PNG export using offscreen HTML5 Canvas (2x retina quality).
 */
export async function exportCanvasAsPng(
  objects: CanvasObject[],
  connections: CanvasConnection[],
  options: CanvasExportOptions
): Promise<void> {
  const svg = generateCanvasSvg(objects, connections, options);
  const scale = options.scale ?? 2; // Default 2x retina

  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth * scale;
        canvas.height = img.naturalHeight * scale;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Canvas 2D context not available'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (!blob) {
              reject(new Error('Failed to create PNG blob'));
              return;
            }
            const pngUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `${slugify(options.title)}-roadmap.png`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(pngUrl);
            resolve();
          },
          'image/png',
          1.0
        );
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render SVG to image'));
    };

    img.src = url;
  });
}

/**
 * Opens a print-optimized window to save or print the roadmap canvas as a vector PDF.
 */
export function exportCanvasAsPdf(
  objects: CanvasObject[],
  connections: CanvasConnection[],
  options: CanvasExportOptions
): void {
  const svg = generateCanvasSvg(objects, connections, options);
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Popup blocked. Please allow popups to export as PDF.');
  }

  printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeXml(options.title)} - Klyro Roadmap</title>
  <style>
    @page {
      size: landscape;
      margin: 10mm;
    }
    body {
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      background: #f8fafc;
      font-family: Inter, system-ui, sans-serif;
    }
    .print-container {
      width: 100%;
      max-width: 100vw;
      display: flex;
      justify-content: center;
    }
    svg {
      width: 100%;
      height: auto;
      max-height: 94vh;
      display: block;
    }
    @media print {
      body { background: #ffffff; }
      .no-print { display: none; }
    }
    .bar {
      width: 100%;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      padding: 10px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-sizing: border-box;
    }
    button {
      background: #0c66e4;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="bar no-print">
    <div>
      <strong>${escapeXml(options.title)}</strong> &mdash; Print or Save as PDF
    </div>
    <button onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="print-container">
    ${svg}
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => {
        window.print();
      }, 300);
    });
  </script>
</body>
</html>`);
  printWindow.document.close();
}
