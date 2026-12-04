import { EmptyState } from './WorkspaceUI.jsx';

function defaultFormatCell(value) {
  if (value === null) {
    return <span class="font-mono text-[11px] text-muted/75" title="Valor vacío (sin pareja)">∅</span>;
  }
  return value;
}

const COLUMN_HEADER_TONES = {
  extra: 'bg-rose-50 text-rose-800',
  missing: 'bg-amber-50 text-amber-900',
  focus: 'bg-[#fcf5df] text-[#7a5710]',
  kept: 'bg-[#e9f4ec] text-brand',
  removed: 'bg-canvas/90 text-muted/65',
};

const COLUMN_BADGE_TONES = {
  extra: 'bg-rose-100 text-rose-800',
  missing: 'bg-amber-100 text-amber-900',
  focus: 'bg-[#f5d77a]/45 text-[#6e4c0b]',
  kept: 'bg-brand/10 text-brand',
  removed: 'bg-line/45 text-muted/85',
};

const COLUMN_CELL_TONES = {
  extra: 'bg-rose-50/45',
  missing: 'bg-amber-50/55',
  focus: 'bg-[#fdf8e8]/75 font-medium text-ink',
  kept: 'bg-[#f4faf6]/60',
  removed: 'bg-canvas/55 text-muted/45',
};

const ROW_TONES = {
  extra: 'bg-rose-50/75 hover:bg-rose-50',
  missing: 'bg-amber-50/85 hover:bg-amber-50',
  kept: 'bg-[#f4faf6]/75 hover:bg-[#ebf5ee]',
  removed: 'bg-canvas/50 text-muted/55 hover:bg-canvas/85',
  accent: 'bg-[#fdf8e8]/80 hover:bg-[#fbf1d4]',
  focus: 'bg-[#fbf2d6] shadow-[inset_3px_0_0_#c99a3a] hover:bg-[#f8ebbf]',
  muted: 'opacity-45 hover:opacity-80',
};

const STATUS_BADGE_TONES = {
  extra: 'border-rose-200 bg-rose-100/90 text-rose-800',
  missing: 'border-amber-300/70 bg-amber-100/90 text-amber-900',
  kept: 'border-[#c4decb] bg-[#eef7f1] text-brand',
  removed: 'border-line/80 bg-paper text-muted/85',
  accent: 'border-[#e6d18a] bg-[#fdf6dc] text-[#7c580f]',
  focus: 'border-[#d4aa4c] bg-[#f8e3a1]/80 text-[#5b3f08]',
  muted: 'border-line/70 bg-paper text-muted/75',
};

function normalizeColumnHighlight(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const defaultBadges = { extra: 'Sobra', missing: 'Falta' };
    return { tone: value, badge: defaultBadges[value] ?? null };
  }
  return value;
}

function normalizeRowStatus(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const defaultLabels = { extra: 'Sobra', missing: 'Falta' };
    return { tone: raw, label: defaultLabels[raw] ?? raw };
  }
  return raw;
}

export function DataTable({
  relation,
  label = 'Datos de la relación',
  compact = false,
  formatCell = defaultFormatCell,
  emptyMessage = 'Ninguna fila cumple esta operación.',
  columnHighlights = null,
  rowStatus = null,
  statusHeader = 'Estado',
  onRowClick = null,
}) {
  const showStatusCol = typeof rowStatus === 'function';
  const interactiveRows = typeof onRowClick === 'function';
  return <div role="region" aria-label={`${label}. Desplázate para ver todas las columnas.`} tabIndex={0} class={`data-table min-w-0 overflow-auto overscroll-contain ${compact ? 'max-h-[380px]' : 'max-h-[560px]'}`}>
    <table class="w-full border-separate border-spacing-0 whitespace-nowrap text-left text-[12.5px]">
      <thead><tr>
        {showStatusCol && <th scope="col" class="sticky top-0 z-10 w-px border-y border-line/80 bg-soft/80 px-3.5 py-2.5 font-sans text-[10.5px] font-semibold text-muted shadow-[inset_0_-1px_0_var(--color-line)]">{statusHeader}</th>}
        {relation.cols.map(column => {
          const highlight = normalizeColumnHighlight(columnHighlights?.[column]);
          const headerTone = (highlight && COLUMN_HEADER_TONES[highlight.tone]) || 'bg-soft/80 text-brand';
          const badgeTone = (highlight && COLUMN_BADGE_TONES[highlight.tone]) || '';
          const isRemoved = highlight?.tone === 'removed';
          return <th key={column} scope="col" class={`sticky top-0 z-10 border-y border-line/80 px-4 py-2.5 font-mono text-[11.5px] font-semibold shadow-[inset_0_-1px_0_var(--color-line)] ${headerTone}`}>
            <span class={isRemoved ? 'line-through decoration-muted/45' : ''}>{column}</span>
            {highlight?.badge && <span class={`ml-1.5 rounded-full px-2 py-0.5 font-sans text-[9.5px] font-semibold tracking-normal ${badgeTone}`}>{highlight.badge}</span>}
          </th>;
        })}
      </tr></thead>
      <tbody>{relation.rows.map((row, index) => {
        const status = showStatusCol ? normalizeRowStatus(rowStatus(row, index)) : null;
        const rowTone = (status && ROW_TONES[status.tone]) || 'even:bg-canvas/45 hover:bg-soft/70';
        return <tr key={index} onClick={interactiveRows ? () => onRowClick(row, index) : undefined} class={`group transition-colors ${rowTone} ${interactiveRows ? 'cursor-pointer' : ''}`}>
          {showStatusCol && <td class="border-b border-line/55 px-3.5 py-2.5">
            {status
              ? <span class={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium ${STATUS_BADGE_TONES[status.tone] || STATUS_BADGE_TONES.muted}`}>{status.icon && <span aria-hidden="true">{status.icon}</span>}{status.label}</span>
              : <span class="text-[11px] font-semibold text-brand/75" aria-label="Coincide">✓</span>}
          </td>}
          {relation.cols.map(column => {
            const highlight = normalizeColumnHighlight(columnHighlights?.[column]);
            const allowColumnCellTone = !status || !['extra', 'missing', 'focus', 'removed'].includes(status.tone);
            const cellTone = allowColumnCellTone && highlight ? (COLUMN_CELL_TONES[highlight.tone] || '') : '';
            return <td key={column} class={`border-b border-line/55 px-4 py-2.5 ${cellTone} ${typeof row[column] === 'number' ? 'tabular-nums font-medium' : ''}`}>{formatCell(row[column], column)}</td>;
          })}
        </tr>;
      })}</tbody>
    </table>
    {!relation.rows.length && <EmptyState glyph="∅" title="Relación vacía" description={emptyMessage} compact/>}
  </div>;
}
