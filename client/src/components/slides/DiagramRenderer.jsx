/**
 * DiagramRenderer.jsx
 *
 * Crisp inline SVG renderers for Architecture diagrams, Flowcharts,
 * Concept Maps, Data Charts (bar, horizontal_bar, line, donut), and
 * bespoke Editorial Illustrations.
 */

import React from 'react';

const truncateLabel = (str = '', max = 26) => {
  const s = String(str).trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

// ─── 1. Architecture Diagram ──────────────────────────────────────────────────
export const ArchitectureDiagram = ({ spec = {}, accent, isDark }) => {
  const nodes = (spec.nodes || []).slice(0, 6);
  const edges = spec.edges || [];
  if (nodes.length === 0) return null;

  const cols = Math.min(3, nodes.length);
  const rows = Math.ceil(nodes.length / cols);
  const BOX_W = 210;
  const BOX_H = 88;
  const GAP_X = 64;
  const GAP_Y = 58;
  const PAD_X = 24;
  const PAD_Y = 20;

  const svgW = PAD_X * 2 + cols * BOX_W + (cols - 1) * GAP_X;
  const svgH = PAD_Y * 2 + rows * BOX_H + (rows - 1) * GAP_Y;

  const posMap = new Map();
  nodes.forEach((node, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = PAD_X + c * (BOX_W + GAP_X);
    const y = PAD_Y + r * (BOX_H + GAP_Y);
    posMap.set(node.id, { x, y, cx: x + BOX_W / 2, cy: y + BOX_H / 2 });
  });

  const layerColors = {
    input: { fill: isDark ? '#1E293B' : '#EEF2FF', stroke: '#4F46E5', tag: 'INPUT' },
    core: { fill: isDark ? '#1F2942' : '#FFFFFF', stroke: accent.primary, tag: 'CORE' },
    storage: { fill: isDark ? '#1B2D36' : '#F0FDFA', stroke: '#0D9488', tag: 'STORE' },
    output: { fill: isDark ? '#2B233D' : '#F5F3FF', stroke: '#7C3AED', tag: 'OUTPUT' },
  };

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-full max-h-[290px]"
      role="img"
      aria-label="System architecture diagram"
    >
      <defs>
        <marker id="arch-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill={accent.primary} />
        </marker>
      </defs>

      {/* Directional edges */}
      {edges.map((edge, idx) => {
        const from = posMap.get(edge.from);
        const to = posMap.get(edge.to);
        if (!from || !to) return null;

        const dx = to.cx - from.cx;
        const dy = to.cy - from.cy;
        const x1 = Math.abs(dx) >= Math.abs(dy)
          ? from.cx + (dx >= 0 ? BOX_W / 2 : -BOX_W / 2)
          : from.cx;
        const y1 = Math.abs(dx) >= Math.abs(dy)
          ? from.cy
          : from.cy + (dy >= 0 ? BOX_H / 2 : -BOX_H / 2);
        const x2 = Math.abs(dx) >= Math.abs(dy)
          ? to.cx + (dx >= 0 ? -BOX_W / 2 - 4 : BOX_W / 2 + 4)
          : to.cx;
        const y2 = Math.abs(dx) >= Math.abs(dy)
          ? to.cy
          : to.cy + (dy >= 0 ? -BOX_H / 2 - 4 : BOX_H / 2 + 4);

        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;

        return (
          <g key={`e-${idx}`}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={accent.primary}
              strokeWidth="2"
              strokeOpacity="0.65"
              markerEnd="url(#arch-arrow)"
            />
            {edge.label && (
              <g>
                <rect
                  x={mx - 36}
                  y={my - 10}
                  width="72"
                  height="18"
                  rx="9"
                  fill={isDark ? '#141B2D' : '#FAF8F5'}
                  stroke={accent.primaryBorder}
                  strokeWidth="1"
                />
                <text
                  x={mx}
                  y={my + 3}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill={isDark ? '#CBD5E1' : '#475569'}
                >
                  {truncateLabel(edge.label, 14)}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Component nodes */}
      {nodes.map((node, idx) => {
        const pos = posMap.get(node.id);
        const style = layerColors[node.layer] || layerColors.core;
        return (
          <g key={node.id || idx}>
            <rect
              x={pos.x}
              y={pos.y}
              width={BOX_W}
              height={BOX_H}
              rx="14"
              fill={style.fill}
              stroke={style.stroke}
              strokeWidth="1.8"
            />
            <rect
              x={pos.x + 12}
              y={pos.y + 10}
              width="48"
              height="16"
              rx="8"
              fill={style.stroke}
              fillOpacity="0.14"
            />
            <text
              x={pos.x + 36}
              y={pos.y + 21}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="700"
              fill={style.stroke}
            >
              {style.tag}
            </text>
            <foreignObject x={pos.x + 12} y={pos.y + 28} width={BOX_W - 24} height={BOX_H - 34}>
              <div xmlns="http://www.w3.org/1999/xhtml" className="leading-tight">
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: isDark ? '#F8FAFC' : '#1E2433',
                    marginBottom: '2px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {node.label}
                </div>
                {node.role && (
                  <div
                    style={{
                      fontSize: '10px',
                      color: isDark ? '#CBD5E1' : '#5B6478',
                      lineHeight: '1.25',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {node.role}
                  </div>
                )}
              </div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
};

// ─── 2. Flowchart Diagram ─────────────────────────────────────────────────────
export const FlowchartDiagram = ({ spec = {}, accent, isDark }) => {
  const nodes = (spec.nodes || []).slice(0, 6);
  const edges = spec.edges || [];
  if (nodes.length === 0) return null;

  const isTwoRows = nodes.length > 4;
  const cols = isTwoRows ? Math.ceil(nodes.length / 2) : nodes.length;
  const rows = isTwoRows ? 2 : 1;

  const BOX_W = 165;
  const BOX_H = 74;
  const GAP_X = 48;
  const GAP_Y = 54;
  const PAD = 18;
  const svgW = PAD * 2 + cols * BOX_W + (cols - 1) * GAP_X;
  const svgH = PAD * 2 + rows * BOX_H + (rows - 1) * GAP_Y;

  const posMap = new Map();
  nodes.forEach((n, idx) => {
    const r = Math.floor(idx / cols);
    const cRaw = idx % cols;
    // Snake second row right-to-left for natural flow
    const c = r % 2 === 1 ? cols - 1 - cRaw : cRaw;
    const x = PAD + c * (BOX_W + GAP_X);
    const y = PAD + r * (BOX_H + GAP_Y);
    posMap.set(n.id, { x, y, cx: x + BOX_W / 2, cy: y + BOX_H / 2 });
  });

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-full max-h-[260px]"
      role="img"
      aria-label="Process flowchart"
    >
      <defs>
        <marker id="flow-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 Z" fill={accent.primary} />
        </marker>
      </defs>

      {edges.map((edge, idx) => {
        const from = posMap.get(edge.from);
        const to = posMap.get(edge.to);
        if (!from || !to) return null;

        const sameRow = Math.abs(from.cy - to.cy) < 10;
        const x1 = sameRow ? from.cx + (to.cx > from.cx ? BOX_W / 2 : -BOX_W / 2) : from.cx;
        const y1 = sameRow ? from.cy : from.cy + BOX_H / 2;
        const x2 = sameRow ? to.cx + (to.cx > from.cx ? -BOX_W / 2 - 4 : BOX_W / 2 + 4) : to.cx;
        const y2 = sameRow ? to.cy : to.cy - BOX_H / 2 - 4;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;

        return (
          <g key={`fe-${idx}`}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={accent.primary}
              strokeWidth="2"
              strokeOpacity="0.7"
              markerEnd="url(#flow-arrow)"
            />
            {edge.label && (
              <g>
                <rect
                  x={mx - 22}
                  y={my - 9}
                  width="44"
                  height="16"
                  rx="8"
                  fill={isDark ? '#141B2D' : '#FFFFFF'}
                  stroke={accent.primaryBorder}
                />
                <text
                  x={mx}
                  y={my + 2}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill={accent.primary}
                >
                  {truncateLabel(edge.label, 8)}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {nodes.map((node, idx) => {
        const pos = posMap.get(node.id);
        const isDecision = node.kind === 'decision';
        const isPill = node.kind === 'start' || node.kind === 'end';
        const rx = isPill ? 36 : isDecision ? 6 : 14;
        const fill =
          node.kind === 'start'
            ? accent.primarySoft
            : node.kind === 'end'
            ? isDark ? '#12332D' : '#F0FDFA'
            : isDecision
            ? isDark ? '#2D2416' : '#FFFBEB'
            : isDark ? '#1F2942' : '#FFFFFF';
        const stroke =
          node.kind === 'end'
            ? '#0D9488'
            : isDecision
            ? '#D97706'
            : accent.primary;

        return (
          <g key={node.id || idx}>
            <rect
              x={pos.x}
              y={pos.y}
              width={BOX_W}
              height={BOX_H}
              rx={rx}
              fill={isDark && node.kind === 'start' ? '#252B48' : fill}
              stroke={stroke}
              strokeWidth="1.8"
              strokeDasharray={isDecision ? '5 3' : undefined}
            />
            <foreignObject x={pos.x + 10} y={pos.y + 8} width={BOX_W - 20} height={BOX_H - 16}>
              <div
                xmlns="http://www.w3.org/1999/xhtml"
                style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  fontSize: '11px',
                  fontWeight: 600,
                  lineHeight: '1.25',
                  color: isDark ? '#F1F5F9' : '#1E2433',
                  overflow: 'hidden',
                }}
              >
                <span style={{ fontSize: '9px', fontWeight: 700, color: stroke, marginBottom: '2px' }}>
                  {node.kind === 'decision' ? 'DECISION' : `STEP ${idx + 1}`}
                </span>
                <span
                  style={{
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {node.label}
                </span>
              </div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
};

// ─── 3. Concept Map Diagram ───────────────────────────────────────────────────
export const ConceptMapDiagram = ({ spec = {}, accent, isDark }) => {
  const nodes = (spec.nodes || []).slice(0, 7);
  const edges = spec.edges || [];
  if (nodes.length === 0) return null;

  const centerNode = nodes.find((n) => n.isCenter) || nodes[0];
  const satellites = nodes.filter((n) => n.id !== centerNode.id);

  const svgW = 760;
  const svgH = 310;
  const cx = svgW / 2;
  const cy = svgH / 2;
  const rx = 250;
  const ry = 108;

  const posMap = new Map();
  posMap.set(centerNode.id, { x: cx, y: cy, isCenter: true });
  satellites.forEach((sat, idx) => {
    const angle = (idx / Math.max(1, satellites.length)) * Math.PI * 2 - Math.PI / 2;
    posMap.set(sat.id, {
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
      isCenter: false,
    });
  });

  const paletteCycle = ['#4F46E5', '#0D9488', '#7C3AED', '#2563EB', '#D97706', '#E11D48'];

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-full max-h-[300px]"
      role="img"
      aria-label="Concept map showing relationships"
    >
      {/* Connections */}
      {edges.map((edge, idx) => {
        const from = posMap.get(edge.from);
        const to = posMap.get(edge.to);
        if (!from || !to) return null;
        const mx = (from.x + to.x) / 2;
        const my = (from.y + to.y) / 2;

        return (
          <g key={`cm-e-${idx}`}>
            <line
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={accent.primary}
              strokeOpacity="0.35"
              strokeWidth="2"
            />
            {edge.label && (
              <g>
                <rect
                  x={mx - 42}
                  y={my - 9}
                  width="84"
                  height="18"
                  rx="9"
                  fill={isDark ? '#141B2D' : '#FAF8F5'}
                  stroke={isDark ? '#334155' : '#E2DDD3'}
                />
                <text
                  x={mx}
                  y={my + 3}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill={isDark ? '#CBD5E1' : '#5B6478'}
                >
                  {truncateLabel(edge.label, 16)}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Satellite nodes */}
      {satellites.map((sat, idx) => {
        const pos = posMap.get(sat.id);
        const col = paletteCycle[idx % paletteCycle.length];
        const w = 152;
        const h = 48;
        return (
          <g key={sat.id || idx}>
            <rect
              x={pos.x - w / 2}
              y={pos.y - h / 2}
              width={w}
              height={h}
              rx="14"
              fill={isDark ? '#1F2942' : '#FFFFFF'}
              stroke={col}
              strokeWidth="1.8"
            />
            <foreignObject x={pos.x - w / 2 + 8} y={pos.y - h / 2 + 4} width={w - 16} height={h - 8}>
              <div
                xmlns="http://www.w3.org/1999/xhtml"
                style={{
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  fontSize: '11px',
                  fontWeight: 700,
                  lineHeight: '1.2',
                  color: isDark ? '#F8FAFC' : '#1E2433',
                }}
              >
                {truncateLabel(sat.label, 34)}
              </div>
            </foreignObject>
          </g>
        );
      })}

      {/* Central Theme Node */}
      <g>
        <rect
          x={cx - 96}
          y={cy - 34}
          width="192"
          height="68"
          rx="20"
          fill={accent.primary}
        />
        <foreignObject x={cx - 86} y={cy - 28} width="172" height="56">
          <div
            xmlns="http://www.w3.org/1999/xhtml"
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              fontSize: '12.5px',
              fontWeight: 800,
              lineHeight: '1.2',
              color: '#FFFFFF',
            }}
          >
            {truncateLabel(centerNode.label, 38)}
          </div>
        </foreignObject>
      </g>
    </svg>
  );
};

// ─── 4. Data Chart Visual ─────────────────────────────────────────────────────
export const DataChartVisual = ({ spec = {}, accent, isDark }) => {
  const points = (spec.dataPoints || []).slice(0, 6);
  if (points.length === 0) return null;

  const chartType = spec.chartType || 'bar';
  const unit = spec.unit || '';
  const colors = ['#4F46E5', '#0D9488', '#7C3AED', '#2563EB', '#D97706', '#E11D48'];
  const maxVal = Math.max(...points.map((p) => Math.abs(Number(p.value) || 0)), 1);

  if (chartType === 'donut') {
    const total = points.reduce((s, p) => s + Math.max(0, Number(p.value) || 0), 0) || 1;
    let accum = 0;
    const R = 64;
    const C = 2 * Math.PI * R;

    return (
      <div className="flex items-center justify-center gap-6 w-full h-full px-2">
        <svg viewBox="0 0 180 180" className="w-44 h-44 shrink-0" role="img" aria-label="Donut chart">
          {points.map((pt, idx) => {
            const val = Math.max(0, Number(pt.value) || 0);
            const frac = val / total;
            const dash = frac * C;
            const offset = -accum * C;
            accum += frac;
            return (
              <circle
                key={idx}
                cx="90"
                cy="90"
                r={R}
                fill="none"
                stroke={colors[idx % colors.length]}
                strokeWidth="24"
                strokeDasharray={`${dash} ${C}`}
                strokeDashoffset={offset}
                transform="rotate(-90 90 90)"
              />
            );
          })}
          <text
            x="90"
            y="88"
            textAnchor="middle"
            fontSize="16"
            fontWeight="800"
            fill={isDark ? '#F8FAFC' : '#1E2433'}
          >
            {points.length} items
          </text>
          <text
            x="90"
            y="106"
            textAnchor="middle"
            fontSize="10"
            fill={isDark ? '#94A3B8' : '#5B6478'}
          >
            {unit || 'Breakdown'}
          </text>
        </svg>

        <div className="space-y-2 flex-1 max-w-xs">
          {points.map((pt, idx) => (
            <div key={idx} className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: colors[idx % colors.length] }}
                />
                <span className={`truncate font-medium ${isDark ? 'text-slate-200' : 'text-[#1E2433]'}`}>
                  {pt.label}
                </span>
              </div>
              <span className="font-bold shrink-0" style={{ color: colors[idx % colors.length] }}>
                {pt.displayValue || `${pt.value}${unit}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (chartType === 'line') {
    const svgW = 540;
    const svgH = 220;
    const padL = 44;
    const padR = 24;
    const padT = 26;
    const padB = 42;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const coords = points.map((pt, idx) => {
      const x = padL + (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
      const y = padT + plotH - (Math.max(0, Number(pt.value) || 0) / maxVal) * plotH;
      return { x, y, pt };
    });

    const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

    return (
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full max-h-[240px]" role="img" aria-label="Line chart">
        {[0, 0.5, 1].map((t, i) => {
          const gy = padT + plotH * (1 - t);
          return (
            <line
              key={i}
              x1={padL}
              y1={gy}
              x2={svgW - padR}
              y2={gy}
              stroke={isDark ? '#334155' : '#E5E0D5'}
              strokeDasharray="3 3"
            />
          );
        })}
        <path d={pathD} fill="none" stroke={accent.primary} strokeWidth="3" strokeLinecap="round" />
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="5.5" fill={accent.primary} stroke="#FFFFFF" strokeWidth="2" />
            <text
              x={c.x}
              y={c.y - 10}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fill={isDark ? '#F8FAFC' : '#1E2433'}
            >
              {c.pt.displayValue || `${c.pt.value}${unit}`}
            </text>
            <text
              x={c.x}
              y={svgH - 14}
              textAnchor="middle"
              fontSize="10"
              fill={isDark ? '#CBD5E1' : '#5B6478'}
            >
              {truncateLabel(c.pt.label, 14)}
            </text>
          </g>
        ))}
      </svg>
    );
  }

  if (chartType === 'horizontal_bar') {
    const svgW = 540;
    const rowH = 38;
    const padT = 14;
    const svgH = Math.max(160, padT * 2 + points.length * rowH);
    const labelW = 145;
    const valueW = 75;
    const barAreaW = svgW - labelW - valueW - 24;

    return (
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full max-h-[240px]" role="img" aria-label="Horizontal bar chart">
        {points.map((pt, idx) => {
          const val = Math.max(0, Number(pt.value) || 0);
          const bw = Math.max(8, (val / maxVal) * barAreaW);
          const y = padT + idx * rowH;
          const col = colors[idx % colors.length];
          return (
            <g key={idx}>
              <text
                x={labelW - 10}
                y={y + 20}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill={isDark ? '#E2E8F0' : '#1E2433'}
              >
                {truncateLabel(pt.label, 20)}
              </text>
              <rect
                x={labelW}
                y={y + 6}
                width={barAreaW}
                height="20"
                rx="7"
                fill={isDark ? 'rgba(255,255,255,0.06)' : '#F2EFE8'}
              />
              <rect
                x={labelW}
                y={y + 6}
                width={bw}
                height="20"
                rx="7"
                fill={col}
                fillOpacity="0.92"
              />
              <text
                x={labelW + barAreaW + 10}
                y={y + 20}
                textAnchor="start"
                fontSize="11.5"
                fontWeight="800"
                fill={isDark ? '#F8FAFC' : '#1E2433'}
              >
                {pt.displayValue || `${val}${unit}`}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // Default: crisp vertical bar chart
  const svgW = 560;
  const svgH = 230;
  const padL = 24;
  const padR = 24;
  const padT = 30;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const slotW = plotW / points.length;
  const barW = Math.min(58, slotW * 0.56);

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-full max-h-[240px]" role="img" aria-label="Bar chart">
      {[0, 0.5, 1].map((t, i) => {
        const gy = padT + plotH * (1 - t);
        return (
          <line
            key={i}
            x1={padL}
            y1={gy}
            x2={svgW - padR}
            y2={gy}
            stroke={isDark ? '#334155' : '#E7E2D8'}
            strokeDasharray={i === 0 ? undefined : '4 4'}
          />
        );
      })}
      {points.map((pt, idx) => {
        const val = Math.max(0, Number(pt.value) || 0);
        const bh = Math.max(6, (val / maxVal) * plotH);
        const bx = padL + idx * slotW + (slotW - barW) / 2;
        const by = padT + plotH - bh;
        const col = colors[idx % colors.length];
        return (
          <g key={idx}>
            <rect x={bx} y={by} width={barW} height={bh} rx="8" fill={col} fillOpacity="0.9" />
            <text
              x={bx + barW / 2}
              y={by - 8}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="800"
              fill={isDark ? '#F8FAFC' : '#1E2433'}
            >
              {pt.displayValue || `${val}${unit}`}
            </text>
            <text
              x={bx + barW / 2}
              y={padT + plotH + 20}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill={isDark ? '#CBD5E1' : '#5B6478'}
            >
              {truncateLabel(pt.label, 14)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// ─── 5. Editorial Educational Illustration ────────────────────────────────────
export const EditorialIllustration = ({ motif = 'knowledge_layers', accent, isDark }) => {
  const strokeMain = accent.primary;
  const strokeSec = accent.secondary || '#0D9488';
  const softFill = isDark ? 'rgba(255,255,255,0.06)' : accent.primarySoft;

  switch (motif) {
    case 'neural_bridge':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-36" aria-hidden="true">
          <circle cx="54" cy="90" r="28" fill={softFill} stroke={strokeMain} strokeWidth="2" />
          <circle cx="186" cy="90" r="28" fill={softFill} stroke={strokeSec} strokeWidth="2" />
          <path d="M82 90 C 110 45, 130 45, 158 90" fill="none" stroke={strokeMain} strokeWidth="2.5" strokeDasharray="5 4" />
          <path d="M82 90 C 110 135, 130 135, 158 90" fill="none" stroke={strokeSec} strokeWidth="2.5" />
          <circle cx="120" cy="56" r="7" fill={strokeMain} />
          <circle cx="120" cy="124" r="7" fill={strokeSec} />
          <text x="54" y="94" textAnchor="middle" fontSize="11" fontWeight="700" fill={strokeMain}>Intuition</text>
          <text x="186" y="94" textAnchor="middle" fontSize="11" fontWeight="700" fill={strokeSec}>Concept</text>
        </svg>
      );

    case 'balance_scale':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-36" aria-hidden="true">
          <line x1="120" y1="34" x2="120" y2="144" stroke={strokeMain} strokeWidth="3" strokeLinecap="round" />
          <line x1="80" y1="144" x2="160" y2="144" stroke={strokeMain} strokeWidth="3" strokeLinecap="round" />
          <line x1="56" y1="64" x2="184" y2="54" stroke={strokeSec} strokeWidth="3" strokeLinecap="round" />
          <rect x="34" y="88" width="46" height="28" rx="8" fill={softFill} stroke={strokeMain} strokeWidth="2" />
          <rect x="160" y="78" width="46" height="28" rx="8" fill={softFill} stroke={strokeSec} strokeWidth="2" />
          <line x1="56" y1="64" x2="56" y2="88" stroke={strokeMain} strokeWidth="1.5" />
          <line x1="184" y1="54" x2="184" y2="78" stroke={strokeSec} strokeWidth="1.5" />
        </svg>
      );

    case 'gear_pipeline':
    case 'blueprint_schematic':
      return (
        <svg viewBox="0 0 240 180" className="w-full h-36" aria-hidden="true">
          <rect x="24" y="42" width="56" height="40" rx="10" fill={softFill} stroke={strokeMain} strokeWidth="2" />
          <rect x="96" y="70" width="56" height="40" rx="10" fill={softFill} stroke={strokeSec} strokeWidth="2" />
          <rect x="164" y="42" width="56" height="40" rx="10" fill={softFill} stroke={strokeMain} strokeWidth="2" />
          <path d="M80 62 L96 86 M152 86 L164 62" stroke={strokeMain} strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="124" cy="136" r="16" fill="none" stroke={strokeSec} strokeWidth="2" />
          <circle cx="124" cy="136" r="5" fill={strokeSec} />
        </svg>
      );

    case 'knowledge_layers':
    default:
      return (
        <svg viewBox="0 0 240 180" className="w-full h-36" aria-hidden="true">
          <polygon points="120,28 202,64 120,100 38,64" fill={softFill} stroke={strokeMain} strokeWidth="2" />
          <polyline points="48,92 120,124 192,92" fill="none" stroke={strokeSec} strokeWidth="2.2" />
          <polyline points="48,116 120,148 192,116" fill="none" stroke={strokeMain} strokeOpacity="0.65" strokeWidth="2.2" />
          <circle cx="120" cy="64" r="8" fill={strokeMain} />
        </svg>
      );
  }
};
