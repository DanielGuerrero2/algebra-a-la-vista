import { useEffect, useMemo, useState } from 'preact/hooks';
import { key } from '../core/engine.js';
import { buildComparisonDiff, buildQueryTrace, explainStep } from '../core/inspector-model.js';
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
  const trace = useMemo(() => buildQueryTrace(root), [root]);
  const [selected, setSelected] = useState(0);
  useEffect(() => setSelected(Math.max(0, trace.steps.length - 1)), [trace]);
  const index = Math.min(selected, Math.max(0, trace.steps.length - 1));
  const currentStep = trace.steps[index] || null;
  const node = currentStep?.node || null;
  const hasMultipleSteps = trace.steps.length > 1;
  const inputIndexSet = useMemo(
    () => new Set(currentStep?.inputIndexes || []),
    [currentStep],
  );
  const inputSteps = useMemo(
    () => (currentStep ? currentStep.inputIndexes.map(i => trace.steps[i]).filter(Boolean) : []),
    [currentStep, trace],
  );
  const outputStep = currentStep && currentStep.outputIndex !== null ? trace.steps[currentStep.outputIndex] : null;
  const diff = useMemo(
    () => (comparison && node && node === root ? buildComparisonDiff(node, comparison) : null),
    [comparison, node, root],
  );
  const stepColumnHighlights = useMemo(() => {
    if (!currentStep || !node || diff) return null;
    if (['join', 'leftjoin', 'rightjoin', 'fulljoin', 'semijoin', 'rightsemijoin', 'antijoin'].includes(currentStep.kind) && node.children.length === 2) {
      const rightCols = new Set(node.children[1].cols);
      const shared = node.children[0].cols.filter(col => rightCols.has(col) && node.cols.includes(col));
      return shared.length ? Object.fromEntries(shared.map(col => [col, { tone: 'focus', badge: 'Enlace' }])) : null;
    }
    if (currentStep.kind === 'project' && node.children.length === 1 && node.cols.length < node.children[0].cols.length) {
      return Object.fromEntries(node.cols.map(col => [col, { tone: 'focus' }]));
    }
    if (currentStep.kind === 'rename' && node.children.length === 1) {
      const prevCols = new Set(node.children[0].cols);
      const renamed = node.cols.filter(col => !prevCols.has(col));
      return renamed.length ? Object.fromEntries(renamed.map(col => [col, { tone: 'focus', badge: 'Renombrada' }])) : null;
    }
    return null;
  }, [currentStep, node, diff]);
  const actualColumnHighlights = useMemo(
    () => (diff && !diff.columnsMatch && diff.extraColumns.length
      ? Object.fromEntries(diff.extraColumns.map(col => [col, 'extra']))
      : stepColumnHighlights),
    [diff, stepColumnHighlights],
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

  const stepNavigator = <div class="trace-panel border-t border-line">
    <div class="trace-header flex items-center justify-between gap-2 px-5 py-3">
      <div class="min-w-0">
        <h3 class="text-xs font-semibold text-ink">Recorrido de la consulta</h3>
        {hasMultipleSteps && <p class="mt-0.5 text-[11px] text-muted">De las tablas de origen al resultado final · pulsa cualquier paso para inspeccionarlo</p>}
      </div>
      {hasMultipleSteps && <div class="flex shrink-0 items-center gap-2">
        <button type="button" class="step-arrow" aria-label="Paso anterior" disabled={index === 0} onClick={() => setSelected(index - 1)}>←</button>
        <span class="whitespace-nowrap text-[11px] tabular-nums text-muted">{index + 1} / {trace.steps.length}</span>
        <button type="button" class="step-arrow" aria-label="Paso siguiente" disabled={index === trace.steps.length - 1} onClick={() => setSelected(index + 1)}>→</button>
      </div>}
    </div>
    <ol class="trace-list" aria-label="Pasos de la consulta">
      {trace.steps.map((step, i) => {
        const isSelected = index === i;
        const isInput = inputIndexSet.has(i);
        const isOutput = currentStep?.outputIndex === i;
        return <li key={i} class={`trace-item ${isSelected ? 'is-selected' : ''} ${isInput ? 'is-input' : ''} ${isOutput ? 'is-output' : ''}`}>
          <button
            type="button"
            aria-label={`Paso ${step.stepNumber}: ${step.name}, ${step.node.label}`}
            aria-current={isSelected ? 'step' : undefined}
            onClick={() => setSelected(i)}
            class="trace-step-btn"
          >
            <span class="trace-rail" aria-hidden="true">
              <span class="trace-num">{step.stepNumber}</span>
            </span>
            <span class="trace-body">
              <span class="trace-tags">
                <span class={`trace-op-tag ${step.isLeaf ? 'is-source' : ''}`}>{step.name}</span>
                {isInput && <span class="trace-rel-tag is-input">Entrada</span>}
                {isOutput && trace.steps.length > 2 && <span class="trace-rel-tag is-output">Siguiente</span>}
                {step.isRoot && hasMultipleSteps && <span class="trace-rel-tag is-final">Final</span>}
              </span>
              <span class="trace-expr">{step.node.label}</span>
              <span class="trace-flow">{step.inputSummary}</span>
            </span>
            <span class={`trace-delta ${step.isEmpty ? 'is-empty' : ''}`}>{step.delta}</span>
          </button>
        </li>;
      })}
    </ol>
  </div>;

  const stepSummary = currentStep && <div class="trace-active-card border-t border-line" aria-label="Detalle del paso seleccionado">
    <div class="flex items-start gap-2.5">
      <span class="trace-active-glyph math" aria-hidden="true">{currentStep.symbol}</span>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="text-[11px] font-bold text-ink">{hasMultipleSteps ? `Paso ${currentStep.stepNumber} · ${currentStep.name}` : currentStep.name}</span>
          <span class="font-mono text-[11px] text-brand">{currentStep.node.label}</span>
        </div>
        <p id="stepExplanation" class="mt-1 text-[12px] leading-relaxed text-muted">{explainStep(node)}</p>
        {hasMultipleSteps && (inputSteps.length > 0 || outputStep) && <div class="trace-lineage">
          {inputSteps.length > 0 && <div class="trace-lineage-group">
            <span class="trace-lineage-label">{inputSteps.length === 1 ? 'Entrada:' : 'Entradas:'}</span>
            {inputSteps.map(src => <button key={src.index} type="button" class="trace-lineage-pill is-input" onClick={() => setSelected(src.index)}>
              <span aria-hidden="true">←</span>
              <span>Paso {src.stepNumber}</span>
              <span class="font-mono">{src.isLeaf ? src.node.label : src.name}</span>
              <span class="trace-lineage-count">({src.node.rows.length})</span>
            </button>)}
          </div>}
          {outputStep && <div class="trace-lineage-group">
            <span class="trace-lineage-label">Pasa a:</span>
            <button type="button" class="trace-lineage-pill is-output" onClick={() => setSelected(outputStep.index)}>
              <span>Paso {outputStep.stepNumber}</span>
              <span class="font-mono">{outputStep.name}</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>}
        </div>}
      </div>
    </div>
  </div>;

  return <section class="panel flex min-w-0 flex-col" aria-labelledby="resultTitle">
    <PanelHeading icon="table" titleId="resultTitle" title={node ? node === root ? 'Resultado final' : `Paso ${index + 1}: ${currentStep.name}` : 'Resultados'}><Button id="csv" variant="ghost" icon="download" disabled={!node} onClick={() => downloadCsv(node, index)}>CSV</Button></PanelHeading>
    {node ? <>
      <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[11.5px] text-muted">
        <span id="resultNote">{node.rows.length} {node.rows.length === 1 ? 'fila' : 'filas'} · {node.cols.length} {node.cols.length === 1 ? 'columna' : 'columnas'}</span>
        <div class="flex items-center gap-2">
          {!currentStep.isRoot && <button type="button" class="trace-jump-final" onClick={() => setSelected(trace.steps.length - 1)}>Ir al final</button>}
          <span class="rounded-full border border-brand/20 bg-soft px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-brand">{currentStep.isRoot ? 'FINAL' : `PASO ${index + 1} DE ${trace.steps.length}`}</span>
        </div>
      </div>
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
      {stepSummary}
      <p class="border-t border-line bg-canvas/50 px-5 py-2 text-[11px] font-medium text-muted">{diff && !diff.correct ? 'Tu resultado actual' : currentStep.isRoot ? 'Filas del resultado final' : `Filas obtenidas en el paso ${index + 1}`}</p>
      <div id="result" aria-live="polite" class="min-h-40"><div key={`${index}:${node.label}:${node.rows.length}`} class="result-fade"><DataTable relation={node} columnHighlights={actualColumnHighlights} rowStatus={actualRowStatus}/></div></div>
      {comparison && <div class="border-y border-line"><div class="bg-highlight-soft px-5 py-3"><h3 class="text-xs font-bold text-ink">Resultado esperado</h3><p class="mt-0.5 text-[11px] text-muted">{diff && !diff.columnsMatch ? 'Las columnas marcadas como «Falta» deben aparecer en tu proyección.' : diff && diff.missingCount > 0 ? 'Las filas marcadas como «Falta» no aparecen en tu resultado actual.' : 'Compáralo con tu consulta actual.'}</p></div><DataTable relation={comparison} label="Resultado esperado" compact columnHighlights={expectedColumnHighlights} rowStatus={expectedRowStatus}/></div>}
      {comparison && stepNavigator}
      {explanation && <div class="solved-card notice-enter mx-4 my-4 rounded-xl p-4" aria-label="Explicación del reto resuelto"><div class="flex items-center gap-2"><span class="solved-badge" aria-hidden="true">✓</span><p class="eyebrow !mb-0 text-brand">RETO RESUELTO</p></div><h3 class="mt-2 font-display text-base font-bold text-ink">¿Por qué funciona tu respuesta?</h3><div class="mt-3 grid gap-3 text-xs leading-relaxed sm:grid-cols-2"><div><strong class="text-brand">Qué demuestra el resultado</strong><p class="mt-1 text-muted">{explanation.result}</p></div><div><strong class="text-brand">La idea algebraica</strong><p class="mt-1 text-muted">{explanation.reason}</p></div></div></div>}
    </> : <EmptyState glyph={error ? '!' : '⋈'} illustration={!error && !stale ? `${import.meta.env.BASE_URL}assets/illustrations/ilustracion-guia-laboratorio-lupa-320.png` : undefined} tone={error ? 'error' : 'default'} title={error ? 'Revisa la expresión' : stale ? 'Tu consulta cambió' : 'Resultado pendiente'} description={error || (stale ? 'Ejecuta la expresión para actualizar las filas y recorrer sus pasos.' : pendingText)} id="result"/>}
  </section>;
}
