export interface CalloutInput {
  id: string;
  ax: number; // City anchor X on screen
  ay: number; // City anchor Y on screen
  width: number;
  height: number;
}

export interface CalloutLayoutOptions {
  viewportWidth: number;
  viewportHeight: number;
  padTop: number;
  padBottom: number;
  padLeft: number;
  padRight: number;
  gapX?: number;
  gapY?: number;
}

export interface ResolvedCallout {
  id: string;
  ax: number; // City anchor X
  ay: number; // City anchor Y
  cx: number; // Card center X
  cy: number; // Card center Y
  left: number; // Card top-left X
  top: number; // Card top-left Y
  width: number;
  height: number;
  edgeX: number; // Point on card border closest to city anchor
  edgeY: number;
  tipX: number; // Arrow tip slightly offset from beacon dot center
  tipY: number;
  arrowPoints: string; // SVG polygon points for arrowhead at city
}

/**
 * Computes non-overlapping screen positions for map callout cards while keeping
 * leader lines and arrowheads accurately anchored on each city's geographic point.
 */
export function resolveCalloutPositions(
  inputs: CalloutInput[],
  options: CalloutLayoutOptions
): ResolvedCallout[] {
  const {
    viewportWidth,
    viewportHeight,
    padTop,
    padBottom,
    padLeft,
    padRight,
    gapX = 10,
    gapY = 10,
  } = options;

  // Keep only anchors that are reasonably within or near the visible map canvas
  const visible = inputs.filter(
    (p) =>
      Number.isFinite(p.ax) &&
      Number.isFinite(p.ay) &&
      p.ax >= -30 &&
      p.ax <= viewportWidth + 30 &&
      p.ay >= -30 &&
      p.ay <= viewportHeight + 30
  );

  if (visible.length === 0) return [];

  // Safe bounding box where cards are allowed to live (never under header, right HUD, or bottom bar)
  const effectivePadRight = viewportWidth >= 1024 ? padRight : 18;
  const minX = padLeft;
  const maxX = Math.max(minX + 180, viewportWidth - effectivePadRight);
  const minY = padTop;
  const maxY = Math.max(minY + 120, viewportHeight - padBottom);

  // Compute centroid of visible city anchors for clean outward radial fanning
  let sumX = 0;
  let sumY = 0;
  for (const p of visible) {
    sumX += p.ax;
    sumY += p.ay;
  }
  const centroidX = sumX / visible.length;
  const centroidY = sumY / visible.length;

  // Deterministic initial placement: nudge cards radially away from cluster centroid
  const nodes = visible.map((p, idx) => {
    let dx = p.ax - centroidX;
    let dy = p.ay - centroidY;
    const dist = Math.hypot(dx, dy);

    if (dist < 1) {
      const angle = (idx / Math.max(1, visible.length)) * Math.PI * 2;
      dx = Math.cos(angle);
      dy = Math.sin(angle);
    } else {
      dx /= dist;
      dy /= dist;
    }

    // Slight vertical/radial offset so the leader line is clearly visible from the start
    const initialOffsetX = dx * 52;
    const initialOffsetY = dy * 38 - 22;

    const halfW = p.width / 2;
    const halfH = p.height / 2;

    const cx = clamp(p.ax + initialOffsetX, minX + halfW, maxX - halfW);
    const cy = clamp(p.ay + initialOffsetY, minY + halfH, maxY - halfH);

    return {
      ...p,
      cx,
      cy,
      halfW,
      halfH,
    };
  });

  // Iterative AABB collision resolution solver (55 passes = <0.2ms for 30 cards)
  const totalIterations = 55;
  const tetherEndIteration = 38;

  for (let iter = 0; iter < totalIterations; iter++) {
    // 1. Separate every overlapping pair of cards
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];

        const diffX = a.cx - b.cx;
        const diffY = a.cy - b.cy;
        const minDistX = a.halfW + b.halfW + gapX;
        const minDistY = a.halfH + b.halfH + gapY;

        const overlapX = minDistX - Math.abs(diffX);
        const overlapY = minDistY - Math.abs(diffY);

        if (overlapX > 0 && overlapY > 0) {
          // Resolve along the axis requiring less displacement (with slight preference for X spread when vertically stacked)
          if (overlapX * 0.85 < overlapY) {
            const dir = diffX !== 0 ? Math.sign(diffX) : a.ax >= b.ax ? 1 : -1;
            const shift = overlapX * 0.52;
            a.cx += dir * shift;
            b.cx -= dir * shift;
          } else {
            const dir = diffY !== 0 ? Math.sign(diffY) : a.ay >= b.ay ? 1 : -1;
            const shift = overlapY * 0.52;
            a.cy += dir * shift;
            b.cy -= dir * shift;
          }
        }
      }
    }

    // 2. Also gently push cards away from directly sitting on top of their own or another city's beacon dot
    for (let i = 0; i < nodes.length; i++) {
      const card = nodes[i];
      const dotRadius = 11;
      const dx = card.cx - card.ax;
      const dy = card.cy - card.ay;
      const ox = card.halfW + dotRadius - Math.abs(dx);
      const oy = card.halfH + dotRadius - Math.abs(dy);
      if (ox > 0 && oy > 0) {
        if (ox < oy) {
          card.cx += (dx >= 0 ? 1 : -1) * ox * 0.35;
        } else {
          card.cy += (dy >= 0 ? 1 : -1) * oy * 0.35;
        }
      }
    }

    // 3. Mild spring attraction toward the city's anchor during early passes so cards stay close to their city
    if (iter < tetherEndIteration) {
      const pullStrength = 0.032 * (1 - iter / tetherEndIteration);
      for (const n of nodes) {
        const dx = n.ax - n.cx;
        const dy = n.ay - n.cy;
        const dist = Math.hypot(dx, dy);
        if (dist > 68) {
          n.cx += dx * pullStrength;
          n.cy += dy * pullStrength;
        }
      }
    }

    // 4. Clamp inside safe viewport bounds
    for (const n of nodes) {
      n.cx = clamp(n.cx, minX + n.halfW, maxX - n.halfW);
      n.cy = clamp(n.cy, minY + n.halfH, maxY - n.halfH);
    }
  }

  // Compute exact border exit points and arrowhead geometry pointing to each city anchor
  return nodes.map((n) => {
    const dx = n.ax - n.cx;
    const dy = n.ay - n.cy;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    // Intersect ray from card center toward anchor with card rectangle border
    const tx = Math.abs(ux) > 1e-4 ? n.halfW / Math.abs(ux) : Infinity;
    const ty = Math.abs(uy) > 1e-4 ? n.halfH / Math.abs(uy) : Infinity;
    const tEdge = Math.min(tx, ty);

    const edgeX = n.cx + ux * tEdge;
    const edgeY = n.cy + uy * tEdge;

    // Arrowhead stops right at the perimeter of the city beacon dot (radius ~6px)
    const dotStop = Math.min(7, dist * 0.35);
    const tipX = n.ax - ux * dotStop;
    const tipY = n.ay - uy * dotStop;

    // Arrowhead triangle wings
    const arrowLen = 9;
    const arrowHalfWidth = 4.2;
    const baseX = tipX - ux * arrowLen;
    const baseY = tipY - uy * arrowLen;
    const perpX = -uy;
    const perpY = ux;

    const leftWingX = baseX + perpX * arrowHalfWidth;
    const leftWingY = baseY + perpY * arrowHalfWidth;
    const rightWingX = baseX - perpX * arrowHalfWidth;
    const rightWingY = baseY - perpY * arrowHalfWidth;

    const arrowPoints = `${tipX.toFixed(1)},${tipY.toFixed(1)} ${leftWingX.toFixed(1)},${leftWingY.toFixed(1)} ${rightWingX.toFixed(1)},${rightWingY.toFixed(1)}`;

    return {
      id: n.id,
      ax: n.ax,
      ay: n.ay,
      cx: n.cx,
      cy: n.cy,
      left: n.cx - n.halfW,
      top: n.cy - n.halfH,
      width: n.width,
      height: n.height,
      edgeX,
      edgeY,
      tipX,
      tipY,
      arrowPoints,
    };
  });
}

function clamp(val: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, val));
}
