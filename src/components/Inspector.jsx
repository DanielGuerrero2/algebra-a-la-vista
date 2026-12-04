import { useEffect, useMemo, useState } from 'preact/hooks';
import { key } from '../core/engine.js';
import { buildComparisonDiff, explainStep } from '../core/inspector-model.js';
import { Button } from './ui.jsx';
import { EmptyState, PanelHeading } from './WorkspaceUI.jsx';
import { DataTable } from './DataTable.jsx';

function downloadCsv(node, step) {
  const quote = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  const csv = '\uFEFF' + [node.cols, ...node.rows.map(row => node.cols.map(col => row[col]))].map(row => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = `resultado-paso-${step + 1}.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Inspector({ root, stale, error, comparison, explanation, pendingText = 'Pulsa «Ejecutar» para ver las filas.' }) {
  const trace = useMemo(() => {
    const nodes = [], indexes = new Map();
    function visit(node) { node.children.forEach(visit); indexes.set(node, nodes.length); nodes.push(node); }
    if (root) visit(root);
    return { nodes, indexes };
  }, [root]);
  const [selected, setSelected] = useState(0);
  useEffect(() => setSelected(Math.max(0, trace.nodes.length - 1)), [trace]);
  const index = Math.min(selected, Math.max(0, trace.nodes.length - 1));
  const node = trace.nodes[index];
  const diff = useMemo(
    () => (comparison && node && node === root ? buildComparisonDiff(node, comparison) : null),
    [comparison, node, root],
  );
  const actualColumnHighlights = useMemo(
    () => (diff && !diff.columnsMatch && diff.extraColumns.length
      ? Object.fromEntries(diff.extraColumns.map(col => [col, 'extra']))
      : null),
    [diff],
  );
  const expectedColumnHighlights = useMemo(
    () => (diff && !diff.columnsMatch && diff.missingColumns.length
      ? Object.fromEntries(diff.missingColumns.map(col => [col, 'missing']))
      : null),
    [diff],
  );
  const actualRowStatus = diff && diff.columnsMatch && diff.extraCount > 0
    ? row => (diff.extraRowKeys.has(key(row)) ? 'extra' : null)
    : null;
  const expectedRowStatus = diff && diff.columnsMatch && diff.missingCount > 0
    ? row => (diff.missingRowKeys.has(key(row)) ? 'missing' : null)
    : null;
  const stepNavigator = <>
    <div class="flex items-center justify-between gap-2 border-t border-line px-5 py-3"><h3 class="text-xs font-semibold">Recorrido de la consulta</h3>{trace.nodes.length > 1 && <div class="flex shrink-0 items-center gap-2"><button class="step-arrow" aria-label="Paso anterior" disabled={index === 0} onClick={() => setSelected(index - 1)}>←</button><span class="whitespace-nowrap text-[10px] tabular-nums text-muted">{index + 1} / {trace.nodes.length}</span><button class="step-arrow" aria-label="Paso siguiente" disabled={index === trace.nodes.length - 1} onClick={() => setSelected(index + 1)}>→</button></div>}</div>
    <div class="space-y-1 px-3 pb-4" aria-label="Pasos de la consulta">{trace.nodes.map((step, i) => <button key={i} aria-label={`Paso ${i + 1}: ${step.label}`} aria-current={index === i ? 'step' : undefined} onClick={() => setSelected(i)} class={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${index === i ? 'bg-soft shadow-[inset_3px_0_0_var(--color-brand)]' : 'hover:bg-accent'}`}><span class={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] ${index === i ? 'border-brand bg-brand text-white' : 'border-line text-muted'}`}>{i + 1}</span><span class="min-w-0 flex-1"><span class="block break-words font-mono text-[11px]">{step.label}</span><span class="mt-1 block text-[9px] text-muted">{step.children.length ? `Entradas: ${step.children.map(n => trace.indexes.get(n) + 1).join(' y ')}` : 'Tabla de origen'}</span></span><span class="shrink-0 text-[10px] text-muted">{step.rows.length} {step.rows.length === 1 ? 'fila' : 'filas'}</span></button>)}</div>
  </>;
  return <section class="panel flex min-w-0 flex-col" aria-labelledby="resultTitle">
    <PanelHeading icon="table" titleId="resultTitle" title={node ? node === root ? 'Resultado final' : node.label : 'Resultados'}><Button id="csv" variant="ghost" icon="download" disabled={!node} onClick={() => downloadCsv(node, index)}>CSV</Button></PanelHeading>
    {node ? <>
      <div class="flex items-center justify-between gap-3 px-5 py-3 text-[11.5px] text-muted"><span id="resultNote">{node.rows.length} {node.rows.length === 1 ? 'fila' : 'filas'} · {node.cols.length} {node.cols.length === 1 ? 'columna' : 'columnas'}</span><span class="rounded-full border border-brand/20 bg-soft px-2.5 py-0.5 text-[9.5px] font-bold tracking-wider text-brand">{node === root ? 'FINAL' : `PASO ${index + 1}`}</span></div>
      {!comparison && stepNavigator}
      {diff && !diff.correct && <div class="flex flex-wrap items-center gap-2 border-t border-line bg-highlight-soft/75 px-5 py-2.5 text-[11px]" role="status" aria-label="Resumen de diferencias">
        <span class="font-semibold text-ink">Diferencias:</span>
        {!diff.columnsMatch ? <>
          {diff.missingColumns.length > 0 && <span class="rounded-full border border-amber-300/70 bg-amber-100/90 px-2.5 py-0.5 font-medium text-amber-900">Faltan columnas: <span class="font-mono">{diff.missingColumns.join(', ')}</span></span>}
          {diff.extraColumns.length > 0 && <span class="rounded-full border border-rose-200 bg-rose-100/90 px-2.5 py-0.5 font-medium text-rose-800">Sobran columnas: <span class="font-mono">{diff.extraColumns.join(', ')}</span></span>}
        </> : <>
          {diff.extraCount > 0 && <span class="rounded-full border border-rose-200 bg-rose-100/90 px-2.5 py-0.5 font-medium text-rose-800">Sobran {diff.extraCount} {diff.extraCount === 1 ? 'fila' : 'filas'}</span>}
          {diff.missingCount > 0 && <span class="rounded-full border border-amber-300/70 bg-amber-100/90 px-2.5 py-0.5 font-medium text-amber-900">Faltan {diff.missingCount} {diff.missingCount === 1 ? 'fila' : 'filas'}</span>}
        </>}
      </div>}
      <p class="border-t border-line bg-canvas/50 px-5 py-2 text-[11px] font-medium text-muted">{diff && !diff.correct ? 'Tu resultado actual' : 'Filas del paso seleccionado'}</p>
      <div id="result" aria-live="polite" class="min-h-40"><div key={`${index}:${node.label}:${node.rows.length}`} class="result-fade"><DataTable relation={node} columnHighlights={actualColumnHighlights} rowStatus={actualRowStatus}/></div></div>
      {comparison && <div class="border-y border-line"><div class="bg-highlight-soft px-5 py-3"><h3 class="text-xs font-bold text-ink">Resultado esperado</h3><p class="mt-0.5 text-[11px] text-muted">{diff && !diff.columnsMatch ? 'Las columnas marcadas como «Falta» deben aparecer en tu proyección.' : diff && diff.missingCount > 0 ? 'Las filas marcadas como «Falta» no aparecen en tu resultado actual.' : 'Compáralo con tu consulta actual.'}</p></div><DataTable relation={comparison} label="Resultado esperado" compact columnHighlights={expectedColumnHighlights} rowStatus={expectedRowStatus}/></div>}
      {comparison && stepNavigator}
      <div class="m-4 flex items-start gap-2.5 rounded-xl border border-line/80 bg-soft/75 p-3.5"><span class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-brand/30 bg-paper text-[10px] font-bold text-brand">i</span><p id="stepExplanation" class="text-[12px] leading-relaxed text-muted">{explainStep(node)}</p></div>
      {explanation && <div class="notice-enter mx-4 mb-4 rounded-xl border border-brand/25 bg-soft p-4" aria-label="Explicación del reto resuelto"><p class="eyebrow text-brand">RETO RESUELTO</p><h3 class="mt-1 font-display text-base font-bold text-ink">¿Por qué funciona tu respuesta?</h3><div class="mt-3 grid gap-3 text-xs leading-relaxed sm:grid-cols-2"><div><strong class="text-brand">Qué demuestra el resultado</strong><p class="mt-1 text-muted">{explanation.result}</p></div><div><strong class="text-brand">La idea algebraica</strong><p class="mt-1 text-muted">{explanation.reason}</p></div></div></div>}
    </> : <EmptyState glyph={error ? '∅' : '⋈'} title={error ? 'Revisa la expresión' : stale ? 'Tu consulta cambió' : 'Resultado pendiente'} description={error || (stale ? 'Ejecuta la expresión para actualizar las filas y recorrer sus pasos.' : pendingText)} id="result"/>}
  </section>;
}
