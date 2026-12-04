import { EmptyState } from './WorkspaceUI.jsx';

function defaultFormatCell(value) {
  if (value === null) {
    return <span class="font-mono text-[11px] text-muted/75" title="Valor vacío (sin pareja)">∅</span>;
  }
  return value;
}

export function DataTable({
  relation,
  label = 'Datos de la relación',
  compact = false,
  formatCell = defaultFormatCell,
  emptyMessage = 'Ninguna fila cumple esta operación.',
  columnHighlights = null,
  rowStatus = null,
}) {
  const showStatusCol = typeof rowStatus === 'function';
  return <div role="region" aria-label={`${label}. Desplázate para ver todas las columnas.`} tabIndex={0} class={`data-table min-w-0 overflow-auto overscroll-contain ${compact ? 'max-h-[380px]' : 'max-h-[560px]'}`}>
    <table class="w-full border-separate border-spacing-0 whitespace-nowrap text-left text-xs">
      <thead><tr>
        {showStatusCol && <th scope="col" class="sticky top-0 z-10 w-px border-y border-line bg-soft px-3 py-3 font-sans text-[10.5px] font-semibold text-muted shadow-[inset_0_-1px_0_var(--color-line)]">Estado</th>}
        {relation.cols.map(column => {
          const highlight = columnHighlights?.[column];
          const headerTone = highlight === 'extra'
            ? 'bg-rose-50 text-rose-800'
            : highlight === 'missing'
              ? 'bg-amber-50 text-amber-900'
              : 'bg-soft text-brand';
          return <th key={column} scope="col" class={`sticky top-0 z-10 border-y border-line px-4 py-3 font-mono text-[11px] font-bold shadow-[inset_0_-1px_0_var(--color-line)] ${headerTone}`}>
            <span>{column}</span>
            {highlight === 'extra' && <span class="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 font-sans text-[9.5px] font-semibold uppercase tracking-wide text-rose-800">Sobra</span>}
            {highlight === 'missing' && <span class="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[9.5px] font-semibold uppercase tracking-wide text-amber-900">Falta</span>}
          </th>;
        })}
      </tr></thead>
      <tbody>{relation.rows.map((row, index) => {
        const status = showStatusCol ? rowStatus(row, index) : null;
        const rowTone = status === 'extra'
          ? 'bg-rose-50/75 hover:bg-rose-50'
          : status === 'missing'
            ? 'bg-amber-50/85 hover:bg-amber-50'
            : 'even:bg-canvas/55 hover:bg-soft/80';
        return <tr key={index} class={`group transition-colors ${rowTone}`}>
          {showStatusCol && <td class="border-b border-line/65 px-3 py-2.5">
            {status === 'extra'
              ? <span class="inline-flex rounded-full border border-rose-200 bg-rose-100/90 px-2 py-0.5 text-[10px] font-semibold text-rose-800">Sobra</span>
              : status === 'missing'
                ? <span class="inline-flex rounded-full border border-amber-300/70 bg-amber-100/90 px-2 py-0.5 text-[10px] font-semibold text-amber-900">Falta</span>
                : <span class="text-[11px] font-semibold text-brand/75" aria-label="Coincide">✓</span>}
          </td>}
          {relation.cols.map(column => {
            const highlight = columnHighlights?.[column];
            const cellTone = !status && highlight === 'extra'
              ? 'bg-rose-50/45'
              : !status && highlight === 'missing'
                ? 'bg-amber-50/55'
                : '';
            return <td key={column} class={`border-b border-line/65 px-4 py-2.5 ${cellTone} ${typeof row[column] === 'number' ? 'tabular-nums font-medium' : ''}`}>{formatCell(row[column], column)}</td>;
          })}
        </tr>;
      })}</tbody>
    </table>
    {!relation.rows.length && <EmptyState glyph="∅" title="Relación vacía" description={emptyMessage} compact/>}
  </div>;
}
