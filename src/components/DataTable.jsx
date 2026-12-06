import { EmptyState } from './WorkspaceUI.jsx';

function defaultFormatCell(value) {
  if (value === null) {
    return <span class="font-mono text-[11px] text-muted/75" title="Valor vacío (sin pareja)">∅</span>;
  }
  return value;
}

const COLUMN_HEADER_TONES = {
  extra: 'bg-danger-soft text-danger-ink',
  missing: 'bg-highlight-soft text-gold-ink',
  focus: 'bg-highlight-soft text-gold-ink',
  kept: 'bg-soft text-brand',
  removed: 'bg-canvas/90 text-muted/80',
};

const COLUMN_BADGE_TONES = {
  extra: 'bg-danger-soft text-danger-ink border border-danger-line',
  missing: 'bg-highlight-soft text-gold-ink border border-gold-line',
  focus: 'bg-highlight/20 text-gold-ink border border-gold-line',
  kept: 'bg-brand/15 text-brand',
  removed: 'bg-line/45 text-muted/90',
};

const COLUMN_CELL_TONES = {
  extra: 'bg-danger-soft/55',
  missing: 'bg-highlight-soft/60',
  focus: 'bg-highlight-soft/75 font-medium text-ink',
  kept: 'bg-soft/55',
  removed: 'bg-canvas/55 text-muted/70',
};

const ROW_TONES = {
  extra: 'bg-danger-soft/75 hover:bg-danger-soft',
  missing: 'bg-highlight-soft/80 hover:bg-highlight-soft',
  kept: 'bg-soft/70 hover:bg-soft',
  removed: 'bg-canvas/50 text-muted/75 hover:bg-canvas/85',
  accent: 'bg-highlight-soft/75 hover:bg-highlight-soft',
  focus: 'bg-highlight-soft shadow-[inset_3px_0_0_var(--color-gold)] hover:bg-highlight-soft/90',
  muted: 'opacity-55 hover:opacity-85',
};

const STATUS_BADGE_TONES = {
  extra: 'border-danger-line bg-danger-soft text-danger-ink',
  missing: 'border-gold-line bg-highlight-soft text-gold-ink',
  kept: 'border-line-strong bg-soft text-brand',
  removed: 'border-line/80 bg-paper text-muted/85',
  accent: 'border-gold-line bg-highlight-soft text-gold-ink',
  focus: 'border-gold bg-highlight-soft text-gold-ink',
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
        {showStatusCol && <th scope="col" class="sticky top-0 z-10 w-px border-y border-line/80 bg-soft/80 px-3.5 py-2.5 font-sans text-[11px] font-semibold text-muted shadow-[inset_0_-1px_0_var(--color-line)]">{statusHeader}</th>}
        {relation.cols.map(column => {
          const highlight = normalizeColumnHighlight(columnHighlights?.[column]);
          const headerTone = (highlight && COLUMN_HEADER_TONES[highlight.tone]) || 'bg-soft/80 text-brand';
          const badgeTone = (highlight && COLUMN_BADGE_TONES[highlight.tone]) || '';
          const isRemoved = highlight?.tone === 'removed';
          return <th key={column} scope="col" class={`sticky top-0 z-10 border-y border-line/80 px-4 py-2.5 font-mono text-[11.5px] font-semibold shadow-[inset_0_-1px_0_var(--color-line)] ${headerTone}`}>
            <span class={isRemoved ? 'line-through decoration-muted/45' : ''}>{column}</span>
            {highlight?.badge && <span class={`ml-1.5 rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold tracking-normal ${badgeTone}`}>{highlight.badge}</span>}
          </th>;
        })}
      </tr></thead>
      <tbody>{relation.rows.map((row, index) => {
        const status = showStatusCol ? normalizeRowStatus(rowStatus(row, index)) : null;
        const rowTone = (status && ROW_TONES[status.tone]) || 'even:bg-canvas/45 hover:bg-soft/70';
        return <tr key={index} onClick={interactiveRows ? () => onRowClick(row, index) : undefined} class={`group transition-colors ${rowTone} ${interactiveRows ? 'cursor-pointer' : ''}`}>
          {showStatusCol && <td class="border-b border-line/55 px-3.5 py-2.5">
            {status
              ? <span class={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE_TONES[status.tone] || STATUS_BADGE_TONES.muted}`}>{status.icon && <span aria-hidden="true">{status.icon}</span>}{status.label}</span>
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
