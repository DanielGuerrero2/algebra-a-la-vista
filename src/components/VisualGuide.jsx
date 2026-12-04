import { Fragment } from 'preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { run } from '../core/engine.js';
import { getOperationHighlights, getStepHighlights } from '../core/guide-highlights.js';
import { GUIDE_EXAMPLES, GUIDE_OPERATIONS } from '../data/guide.js';
import { DataTable } from './DataTable.jsx';
import { Expression } from './Editor.jsx';
import { Button, Icon } from './ui.jsx';

const STEP_META = [
  { symbol: null, kind: 'Relación origen', hint: 'Tabla completa' },
  { symbol: 'σ', kind: 'Selección', hint: 'Filtra filas' },
  { symbol: 'π', kind: 'Proyección', hint: 'Elige columnas' },
];

const MODAL_TABS = [
  { id: 'walkthrough', symbol: 'σ→π', label: 'Recorrido' },
  { id: 'operations', symbol: '⋈', label: 'Operaciones' },
  { id: 'execute', symbol: '↗', label: 'Cómo ejecutar' },
  { id: 'reference', symbol: 'ρ', label: 'Sintaxis y símbolos' },
];

function GuideLegend({ items }) {
  if (!items?.length) return null;
  return <div class="guide-legend" aria-label="Leyenda visual">
    {items.map(item => (
      <span key={item.label} class={`guide-legend-item is-${item.tone}`}>
        <span class="guide-legend-dot" aria-hidden="true"/>
        {item.label}
      </span>
    ))}
  </div>;
}

export function VisualGuide({ data, dataset = 0, variant = 'page', onLoadExample }) {
  const isModal = variant === 'modal';
  const id = useId();
  const stepButtons = useRef([]);
  const tabButtons = useRef([]);
  const [modalTab, setModalTab] = useState('walkthrough');
  const [selected, setSelected] = useState(isModal ? 1 : 0);
  const [stepViewMode, setStepViewMode] = useState('changes');
  const [method, setMethod] = useState('visual');
  const [selectedOperation, setSelectedOperation] = useState(0);
  const [activeFocusKey, setActiveFocusKey] = useState(null);

  useEffect(() => {
    setActiveFocusKey(null);
  }, [selectedOperation, dataset]);

  const example = GUIDE_EXAMPLES[dataset];
  const operations = GUIDE_OPERATIONS[dataset];
  const operation = operations[selectedOperation];
  const operationResult = useMemo(() => run(operation.expression, data.relations), [operation, data]);
  const operationInputs = useMemo(() => operation.inputs.map(expression => ({ expression, result: run(expression, data.relations) })), [operation, data]);
  const joinColumns = operation.symbol === '⋈' ? operationInputs[0].result.cols.filter(column => operationInputs[1].result.cols.includes(column)) : [];
  const operationHighlights = useMemo(
    () => getOperationHighlights(operation.symbol, operationInputs[0].result, operationInputs[1].result, operationResult, activeFocusKey),
    [operation, operationInputs, operationResult, activeFocusKey]
  );

  const results = useMemo(() => example.steps.map(step => run(step.expression, data.relations)), [example, data]);
  const step = example.steps[selected];
  const stepMeta = STEP_META[selected];
  const result = results[selected];
  const previous = results[Math.max(0, selected - 1)];
  const stepHighlights = useMemo(
    () => getStepHighlights(selected, previous, result, step.expression),
    [selected, previous, result, step]
  );
  const showStepChanges = Boolean(stepHighlights) && stepViewMode === 'changes';
  const removedRows = previous.rows.length - result.rows.length;
  const removedColumns = previous.cols.filter(column => !result.cols.includes(column));
  const stepDeltaLabel = selected === 0
    ? `${result.rows.length} filas · ${result.cols.length} columnas`
    : removedRows > 0
      ? `−${removedRows} ${removedRows === 1 ? 'fila' : 'filas'}`
      : removedColumns.length > 0
        ? `−${removedColumns.length} ${removedColumns.length === 1 ? 'columna' : 'columnas'}`
        : 'Sin cambios';

  function selectStep(nextIndex, moveFocus = false) {
    setSelected(nextIndex);
    if (moveFocus) stepButtons.current[nextIndex]?.focus();
  }

  function toggleFocusKey(key) {
    if (key === null || key === undefined) return;
    setActiveFocusKey(current => (current === key ? null : key));
  }

  function handleStepKeyDown(event, index) {
    const last = example.steps.length - 1;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectStep(index === last ? 0 : index + 1, true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectStep(index === 0 ? last : index - 1, true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectStep(0, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectStep(last, true);
    }
  }

  function handleTabKeyDown(event, index) {
    const last = MODAL_TABS.length - 1;
    let next = null;
    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    if (next !== null) {
      event.preventDefault();
      setModalTab(MODAL_TABS[next].id);
      tabButtons.current[next]?.focus();
    }
  }

  const symbols = [
    ['σ', 'Selección · filtrar filas', 'Conserva las filas que cumplen una condición.', example.steps[1].expression],
    ['π', 'Proyección · elegir columnas', 'Conserva las columnas que elijas y elimina filas duplicadas.', example.steps[2].expression],
    ['⋈', 'Join natural', 'Une filas que coinciden en todas las columnas de igual nombre. Sin columnas comunes, combina todas las filas.', example.join],
    ['∪', 'Unión', 'Reúne las filas de ambas relaciones sin repetirlas.'],
    ['−', 'Diferencia', 'Conserva las filas de la primera relación que no están en la segunda.'],
    ['∩', 'Intersección', 'Conserva las filas que aparecen en ambas relaciones.'],
    ['÷', 'División', 'Conserva los valores de la primera relación relacionados con todos los valores del divisor.'],
    ['ρ', 'Renombrado', 'Cambia el nombre de una relación o columna para distinguirla en una consulta.'],
    ['⟕', 'Join externo', 'Conserva también las filas sin pareja y completa con valores nulos.'],
    ['⋉', 'Semijoin', 'Conserva solo las filas de la primera relación que tienen pareja.'],
    ['▷', 'Antijoin', 'Conserva las filas de la primera relación que no tienen pareja.'],
  ];

  const inputHighlightConfigs = operationHighlights ? [operationHighlights.left, operationHighlights.right] : [null, null];
  const showWalkthrough = !isModal || modalTab === 'walkthrough';
  const showOperations = !isModal || modalTab === 'operations';
  const showExecute = !isModal || modalTab === 'execute';
  const showReference = !isModal || modalTab === 'reference';

  const syntaxContent = <>
    <dl>
      <div><dt>Selección · filtrar filas</dt><dd><code><b>σ</b> <span>columna &gt; valor</span> <b>(</b>Relación<b>)</b></code><p>Escribe el símbolo, una condición completa y la relación entre paréntesis.</p></dd></div>
      <div><dt>Proyección · elegir columnas</dt><dd><code><b>π</b> <span>columna, otraColumna</span> <b>(</b>Relación<b>)</b></code><p>Separa las columnas con comas y usa sus nombres exactos, sin comillas.</p></dd></div>
      <div><dt>Join · conectar tablas</dt><dd><code>Relación <b>⋈</b> OtraRelación</code><p>Escribe una relación a cada lado. El enlace usa las columnas que tienen el mismo nombre.</p></dd></div>
      <div><dt>Renombrado · distinguir columnas</dt><dd><code><b>ρ</b> alias <b>(</b>Relación<b>)</b></code><p>Un alias es un nombre corto para una tabla. Con el alias <code>C</code>, puedes escribir <code>C.precio</code>. Para renombrar una sola columna, usa <code>ρ nuevo←anterior (Relación)</code>.</p></dd></div>
      <div><dt>Más joins · conservar o comparar filas</dt><dd><code>Relación <b>⟕</b> OtraRelación</code><p>También están ⟖, ⟗, ⋉, ⋊ y ▷. Usa una condición explícita con ⋈ cuando las columnas estén diferenciadas.</p></dd></div>
    </dl>
    <p>«Relación», «columna» y «valor» son marcadores: sustitúyelos por nombres y datos de tu base, como en el ejemplo de arriba.</p>
  </>;

  const symbolsContent = <div class="guide-symbols">{symbols.map(([symbol, title, text, expression]) => <article key={symbol}><span class="math" aria-hidden="true">{symbol}</span><div><h3>{title} <span class="sr-only">{symbol}</span></h3><p>{text}</p>{expression && <code>{expression}</code>}</div></article>)}<p class="guide-set-note">Para ∪, − e ∩, ambas relaciones deben tener las mismas columnas y tipos de datos.</p></div>;

  const tipsContent = <ul class="guide-tips"><li>Respeta los nombres de tablas y columnas, incluidas mayúsculas y minúsculas. Puedes consultar las tablas originales desde la navegación.</li><li>Escribe texto entre comillas simples, como <code>'Chih'</code>, y números sin comillas ni separadores, como <code>1000000</code>.</li><li>Cierra todos los paréntesis. Combina condiciones con <code>and</code> (todas) u <code>or</code> (alguna).</li><li>Una tabla vacía puede ser un resultado válido: ninguna fila cumple la condición.</li><li>Usa Deshacer y Rehacer para recorrer tus consultas ejecutadas. Las tablas originales se conservan.</li></ul>;

  return <div class={`visual-guide ${isModal ? 'is-modal' : ''}`}>
    {isModal ? (
      <div class="guide-modal-tabs" role="tablist" aria-label="Secciones de la guía visual">
        {MODAL_TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={element => { tabButtons.current[index] = element; }}
            type="button"
            role="tab"
            id={`${id}-tab-${tab.id}`}
            aria-selected={modalTab === tab.id}
            aria-controls={`${id}-panel-${tab.id}`}
            tabIndex={modalTab === tab.id ? 0 : -1}
            onClick={() => setModalTab(tab.id)}
            onKeyDown={event => handleTabKeyDown(event, index)}
          >
            <span class="guide-modal-tab-symbol math" aria-hidden="true">{tab.symbol}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>
    ) : (
      <div class="guide-intro"><div><p class="eyebrow">GUÍA VISUAL · {data.title}</p><h3>De una tabla a una respuesta.</h3><p>Una consulta transforma una tabla en otra. Sigue el recorrido y observa qué cambia en cada paso.</p></div><span class="guide-intro-mark" aria-hidden="true">σ<span>→</span>π</span></div>
    )}

    {showWalkthrough && <div role={isModal ? 'tabpanel' : undefined} id={isModal ? `${id}-panel-walkthrough` : undefined} aria-labelledby={isModal ? `${id}-tab-walkthrough` : undefined} class={isModal ? 'guide-modal-panel result-fade' : ''}>
      <div class="guide-goal">
        <span class="guide-goal-icon" aria-hidden="true"><Icon name="table" size={18}/></span>
        <p><span class="guide-goal-tag">Queremos</span> {example.goal}</p>
        <span class="guide-goal-base">{data.title}</span>
      </div>
      <div class="guide-flow" role="group" aria-label="Pasos del ejemplo">
        {example.steps.map((item, index) => {
          const meta = STEP_META[index];
          const stepResult = results[index];
          const state = selected === index ? 'active' : index < selected ? 'done' : 'upcoming';
          return <Fragment key={item.expression}>
            {index > 0 && <span class={`guide-flow-arrow ${index <= selected ? 'is-reached' : ''}`} aria-hidden="true">→</span>}
            <button
              ref={element => { stepButtons.current[index] = element; }}
              type="button"
              data-state={state}
              aria-pressed={selected === index}
              aria-controls={`${id}-preview`}
              onClick={() => selectStep(index)}
              onKeyDown={event => handleStepKeyDown(event, index)}
            >
              <span class="guide-step-symbol" aria-hidden="true">{meta.symbol ? <span class="math">{meta.symbol}</span> : <Icon name="table" size={20}/>}</span>
              <span class="guide-step-body">
                <span class="guide-step-top">
                  <small>Paso {index + 1}</small>
                  <span class="guide-step-dims" aria-hidden="true">{stepResult.rows.length}×{stepResult.cols.length}</span>
                </span>
                <strong>{item.title}</strong>
              </span>
            </button>
          </Fragment>;
        })}
      </div>
      <div class="guide-preview" id={`${id}-preview`}>
        <div class="guide-step-copy" aria-live="polite" aria-atomic="true">
          <div class="guide-step-split">
            <div class="guide-step-main">
              <span class="guide-step-badge">Paso {selected + 1} de {example.steps.length} · {stepMeta.kind}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
            <div class="guide-step-aside">
              <div class="guide-expression-wrap">
                <div class="guide-expression-head">
                  <span>Expresión</span>
                  <span class="guide-expression-hint">{stepMeta.hint}</span>
                </div>
                <code class="guide-expression"><Expression text={step.expression} tables={data.relations}/></code>
              </div>
              <div class="guide-step-pills">
                <span class={`guide-metric-pill ${selected > 0 && removedRows > 0 ? 'is-changed' : ''}`}>
                  Filas: <strong>{selected ? `${previous.rows.length} → ${result.rows.length}` : result.rows.length}</strong>
                </span>
                <span class={`guide-metric-pill ${selected > 0 && removedColumns.length > 0 ? 'is-changed' : ''}`}>
                  Columnas: <strong>{selected ? `${previous.cols.length} → ${result.cols.length}` : result.cols.length}</strong>
                </span>
                <span class={`guide-step-delta ${selected > 0 ? 'is-changed' : ''}`}>{stepDeltaLabel}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="guide-result-heading">
          <div>
            <span>{showStepChanges ? 'Qué cambia en la tabla' : 'Resultado de este paso'}</span>
            <strong>{result.rows.length} {result.rows.length === 1 ? 'fila' : 'filas'} · {result.cols.length} {result.cols.length === 1 ? 'columna' : 'columnas'}</strong>
          </div>
          {stepHighlights && <div class="guide-view-toggle" role="group" aria-label="Modo de visualización de la tabla">
            <button type="button" aria-pressed={stepViewMode === 'changes'} onClick={() => setStepViewMode('changes')}>Ver qué cambia</button>
            <button type="button" aria-pressed={stepViewMode === 'result'} onClick={() => setStepViewMode('result')}>Solo resultado</button>
          </div>}
        </div>
        {showStepChanges && <GuideLegend items={stepHighlights.legend}/>}
        <div key={`${selected}-${stepViewMode}`} class="result-fade">
          <DataTable
            relation={showStepChanges ? stepHighlights.tableRelation : result}
            label={`Paso ${selected + 1} de la guía: ${step.title}`}
            compact
            columnHighlights={showStepChanges ? stepHighlights.columnHighlights : null}
            rowStatus={showStepChanges ? stepHighlights.rowStatus : null}
            statusHeader={showStepChanges && stepHighlights.statusHeader ? stepHighlights.statusHeader : 'Estado'}
          />
        </div>
        <div class="guide-preview-footer">
          <span class="guide-preview-meta">Paso {selected + 1} de {example.steps.length} · Base {data.title}</span>
          <div class="guide-preview-nav">
            {onLoadExample && <Button variant="default" icon="play" onClick={() => onLoadExample(step.expression)}>Cargar este paso</Button>}
            <Button variant="ghost" disabled={selected === 0} onClick={() => selectStep(selected - 1)}>Anterior</Button>
            <Button variant={selected === example.steps.length - 1 ? 'default' : 'primary'} onClick={() => selectStep((selected + 1) % example.steps.length)}>{selected === example.steps.length - 1 ? 'Volver al inicio' : 'Siguiente paso'} <Icon name={selected === example.steps.length - 1 ? 'reset' : 'arrow'}/></Button>
          </div>
        </div>
      </div>
      <p class="guide-reading"><strong>Empieza por la tabla entre paréntesis.</strong> Luego, σ filtra las filas y π elige las columnas. Cada operación usa el resultado de la anterior.</p>
      {!onLoadExample && <div class="guide-action mb-6"><a class="font-semibold text-brand underline" href="#primera-consulta">Haz tu primera consulta</a><p>Practica el filtro con la tabla Casa ya cargada.</p></div>}
    </div>}

    {showOperations && <section id={isModal ? `${id}-panel-operations` : 'operaciones'} role={isModal ? 'tabpanel' : undefined} tabIndex={-1} class={`guide-operations ${isModal ? 'guide-modal-panel result-fade' : ''}`} aria-labelledby={isModal ? `${id}-tab-operations` : `${id}-operations`}>
      <div class="guide-section-heading"><span class="guide-section-number math" aria-hidden="true">⋈</span><div><p class="eyebrow">EXPLORA MÁS OPERACIONES</p><h3 id={`${id}-operations`}>Dos relaciones, una nueva respuesta.</h3></div></div>
      <p>Elige una operación para comparar sus entradas con el resultado. Cada ejemplo utiliza la base {data.title}.</p>
      <div class="guide-operation-picker" role="group" aria-label="Operación del ejemplo">
        {operations.map((item, index) => <button key={item.symbol} type="button" aria-pressed={selectedOperation === index} aria-controls={`${id}-operation-preview`} onClick={() => setSelectedOperation(index)}><span class="math" aria-hidden="true">{item.symbol}</span>{item.title}</button>)}
      </div>
      <div id={`${id}-operation-preview`} class="guide-operation-preview">
        <div key={selectedOperation} class="result-fade">
          <div class="guide-step-copy">
            <div class="guide-step-split">
              <div class="guide-step-main">
                <h3>{operation.title}</h3>
                {operation.symbol === '÷' && <p><strong>¿Quién cumple todos los requisitos de la segunda tabla?</strong></p>}
                <p>{operation.text}</p>
                {joinColumns.length > 0 && <p>Busca los mismos valores de <strong>{joinColumns.join(', ')}</strong> en ambas tablas para ver qué filas se conectan.</p>}
              </div>
              <div class="guide-step-aside">
                <div class="guide-expression-wrap">
                  <span>Expresión</span>
                  <code class="guide-expression"><Expression text={operation.expression} tables={data.relations}/></code>
                </div>
              </div>
            </div>
          </div>
          {(operationHighlights?.legend?.length > 0 || operationHighlights?.focusValues?.length > 0) && (
            <div class="guide-meta-strip">
              {operationHighlights && <GuideLegend items={operationHighlights.legend}/>}
              {operationHighlights?.focusValues?.length > 0 && (
                <div class="guide-tracer" role="group" aria-label={operationHighlights.focusLabel}>
                  <span class="guide-tracer-label">{operationHighlights.focusLabel}:</span>
                  <div class="guide-tracer-chips">
                    <button type="button" aria-pressed={activeFocusKey === null} onClick={() => setActiveFocusKey(null)}>Todos</button>
                    {operationHighlights.focusValues.map(item => (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={activeFocusKey === item.key}
                        class={item.matched ? 'is-matched' : 'is-unmatched'}
                        onClick={() => toggleFocusKey(item.key)}
                      >
                        <span>{item.label}</span>
                        {operation.symbol === '÷' && <span class="guide-tracer-mark" aria-hidden="true">{item.matched ? '✓' : '·'}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div class="guide-operation-tables">
            {operationInputs.map(({ expression, result: inputResult }, index) => {
              const cfg = inputHighlightConfigs[index];
              const canClickRow = Boolean(operationHighlights?.getRowKey) && (operation.symbol === '⋈' || index === 0);
              return <div key={expression} class="guide-operation-table">
                <div class="guide-result-heading"><span>ENTRADA {index + 1}</span><strong>{inputResult.rows.length} filas · {inputResult.cols.length} columnas</strong></div>
                <code class="guide-input-expression"><Expression text={expression} tables={data.relations}/></code>
                <DataTable
                  relation={inputResult}
                  label={`Entrada ${index + 1} de ${operation.title}`}
                  compact
                  columnHighlights={cfg?.columnHighlights ?? null}
                  rowStatus={cfg?.rowStatus ?? null}
                  statusHeader={cfg?.statusHeader ?? 'Estado'}
                  onRowClick={canClickRow ? row => toggleFocusKey(operationHighlights.getRowKey(row)) : null}
                />
              </div>;
            })}
          </div>
          <div class="guide-result-heading"><span>RESULTADO · {operation.title.toUpperCase()}</span><strong>{operationResult.rows.length} filas · {operationResult.cols.length} columnas</strong></div>
          <DataTable
            relation={operationResult}
            label={`Resultado de ${operation.title}`}
            compact
            columnHighlights={operationHighlights?.result?.columnHighlights ?? null}
            rowStatus={operationHighlights?.result?.rowStatus ?? null}
            statusHeader={operationHighlights?.result?.statusHeader ?? 'Estado'}
            onRowClick={operationHighlights?.getRowKey ? row => toggleFocusKey(operationHighlights.getRowKey(row)) : null}
          />
        </div>
        {onLoadExample && <div class="guide-preview-footer"><span>Prueba esta expresión en el laboratorio</span><Button variant="primary" icon="play" onClick={() => onLoadExample(operation.expression)}>Cargar ejemplo en el editor</Button></div>}
      </div>
    </section>}

    {!isModal && <details class="guide-syntax guide-reference">
      <summary>Cómo escribir los símbolos <span class="math" aria-hidden="true">σ π ⋈</span></summary>
      {syntaxContent}
    </details>}

    {showExecute && <section id={isModal ? `${id}-panel-execute` : undefined} role={isModal ? 'tabpanel' : undefined} class={`guide-execution ${isModal ? 'guide-modal-panel result-fade' : ''}`} aria-labelledby={isModal ? `${id}-tab-execute` : `${id}-execute`}>
      <div class="guide-execution-top">
        <div class="guide-section-heading"><span class="guide-section-number" aria-hidden="true">↗</span><div><p class="eyebrow">AHORA, EN EL LABORATORIO</p><h3 id={`${id}-execute`}>Cómo ejecutar tu consulta</h3></div></div>
        <div class="guide-methods" role="group" aria-label="Forma de construir la consulta">{[['visual', 'Constructor visual'], ['code', 'Editor de símbolos']].map(([value, label]) => <button key={value} type="button" aria-pressed={method === value} aria-controls={`${id}-instructions`} onClick={() => setMethod(value)}>{label}</button>)}</div>
      </div>
      <ol id={`${id}-instructions`} class="guide-instructions">
        {method === 'visual' ? <>
          <li><strong>Elige tu base y tabla inicial.</strong> Abre una base en la navegación, entra en Práctica libre y selecciona la tabla del ejemplo.</li>
          <li><strong>Configura una operación.</strong> Elige «Filtrar filas» o «Elegir columnas» y revisa la vista previa.</li>
          <li><strong>Pulsa «Añadir paso».</strong> Incorpora la operación a tu consulta. Puedes añadir otra sobre ese resultado.</li>
          <li><strong>Pulsa «Ejecutar y ver resultado».</strong> Recorre los pasos para comparar la tabla inicial y cada transformación.</li>
        </> : <>
          <li><strong>Elige la base del ejemplo.</strong> Abre Editor de símbolos y escribe la expresión completa que aparece abajo.</li>
          <li><strong>Inserta los símbolos.</strong> Usa los botones del editor o escribe <code>sigma</code>, <code>pi</code> o <code>join</code>; se convierten automáticamente.</li>
          <li><strong>Revisa y pulsa «Ejecutar».</strong> El editor señala errores y explica cómo corregirlos al dejar de escribir. También puedes ejecutar con <kbd>Ctrl</kbd> + <kbd>Enter</kbd> o <kbd>⌘</kbd> + <kbd>Enter</kbd>.</li>
          <li><strong>Explora «Resultado».</strong> Revisa las filas y el recorrido de la consulta. Si estás resolviendo un ejercicio, pulsa «Comprobar reto» para validar tu respuesta.</li>
        </>}
      </ol>
      <div class="guide-execution-footer">
        <code class="guide-expression"><Expression text={example.steps[2].expression} tables={data.relations}/></code>
        {onLoadExample ? <div class="guide-action"><Button variant="primary" icon="play" onClick={() => onLoadExample(example.steps[2].expression)}>Cargar ejemplo en el editor</Button><p>Reemplaza tu consulta actual. Después, pulsa «Ejecutar».</p></div>
          : <div class="guide-action"><a class="font-semibold text-brand underline" href="#laboratorio">Ir al laboratorio</a><p>Encontrarás esta guía en el botón «Guía visual» del laboratorio.</p></div>}
      </div>
    </section>}

    {isModal ? showReference && <div role="tabpanel" id={`${id}-panel-reference`} aria-labelledby={`${id}-tab-reference`} class="guide-modal-panel guide-modal-reference result-fade">
      <section class="guide-syntax">
        <div class="guide-section-heading"><span class="guide-section-number math" aria-hidden="true">σ</span><div><p class="eyebrow">SINTAXIS RÁPIDA</p><h3>Cómo escribir los símbolos</h3></div></div>
        {syntaxContent}
      </section>
      <section class="guide-reference-block">
        <div class="guide-section-heading"><span class="guide-section-number math" aria-hidden="true">⋈</span><div><p class="eyebrow">REFERENCIA</p><h3>Diccionario de símbolos</h3></div></div>
        {symbolsContent}
      </section>
      <section class="guide-reference-block">
        <div class="guide-section-heading"><span class="guide-section-number" aria-hidden="true"><Icon name="help" size={20}/></span><div><p class="eyebrow">DIAGNÓSTICO</p><h3>Si una consulta no sale como esperabas</h3></div></div>
        {tipsContent}
      </section>
    </div> : <>
      <details class="guide-reference"><summary>Diccionario de símbolos <span class="math" aria-hidden="true">σ π ⋈</span></summary>{symbolsContent}</details>
      <details class="guide-reference"><summary>Si una consulta no sale como esperabas <Icon name="help"/></summary>{tipsContent}</details>
    </>}
  </div>;
}
