import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { build, builderIssue, suggestJoinTable } from '../core/lab-model.js';
import { run } from '../core/engine.js';
import { Button, Field, Icon } from './ui.jsx';
import { Expression } from './Editor.jsx';

const operations = {
  select: ['σ', 'Filtrar filas', 'Conserva las filas que cumplen una o varias condiciones.', 'Filas'],
  project: ['π', 'Elegir columnas', 'Conserva solo las columnas elegidas y elimina filas repetidas.', 'Columnas'],
  join: ['⋈', 'Conectar tablas', 'Une filas que coinciden en las columnas con el mismo nombre.', 'Relacionar'],
  renameRelation: ['ρ', 'Renombrar relación', 'Da un alias a la relación y califica sus columnas.', 'Alias'],
  renameColumn: ['ρ', 'Renombrar columna', 'Cambia el nombre de una columna.', 'Columna'],
  thetaJoin: ['⋈', 'Join con condición', 'Combina filas que cumplen una condición explícita.', 'Explícito'],
  leftJoin: ['⟕', 'Join externo izquierdo', 'Conserva todas las filas de la relación actual.', 'Izquierdo'],
  rightJoin: ['⟖', 'Join externo derecho', 'Conserva todas las filas de la segunda relación.', 'Derecho'],
  fullJoin: ['⟗', 'Join externo completo', 'Conserva las filas sin pareja de ambas relaciones.', 'Completo'],
  semiJoin: ['⋉', 'Semijoin izquierdo', 'Conserva filas de la relación actual que tienen pareja.', 'Con pareja'],
  rightSemiJoin: ['⋊', 'Semijoin derecho', 'Conserva filas de la segunda relación que tienen pareja.', 'Con pareja'],
  antiJoin: ['▷', 'Antijoin', 'Conserva filas de la relación actual sin pareja.', 'Sin pareja'],
  union: ['∪', 'Unión', 'Reúne filas de dos relaciones compatibles.', 'Sumar'],
  difference: ['−', 'Diferencia', 'Retira las filas presentes en la segunda relación.', 'Restar'],
  intersect: ['∩', 'Intersección', 'Conserva las filas que aparecen en ambas relaciones.', 'Comunes'],
  divide: ['÷', 'División', 'Busca valores relacionados con todos los de la segunda relación.', 'Todos'],
  insert: ['∪', 'Alta', 'Añade una fila utilizando la unión.', 'Insertar'],
  delete: ['−', 'Baja', 'Retira las filas que cumplen tus condiciones.', 'Eliminar'],
  update: ['↦', 'Modificar', 'Sustituye filas mediante diferencia y unión.', 'Actualizar'],
};

const comparators = [
  ['=', '= igual'],
  ['!=', '!= distinto'],
  ['>', '> mayor'],
  ['<', '< menor'],
  ['>=', '>= mayor o igual'],
  ['<=', '<= menor o igual'],
];

const advancedGroups = [
  ['Nombres de tablas y columnas', ['renameRelation', 'renameColumn']],
  ['Joins avanzados', ['thetaJoin', 'leftJoin', 'rightJoin', 'fullJoin', 'semiJoin', 'rightSemiJoin', 'antiJoin']],
  ['Comparar relaciones', ['union', 'difference', 'intersect', 'divide']],
  ['Modificar datos', ['insert', 'delete', 'update']],
];

function firstFilter(relation, column = relation.cols[0]) {
  return { column, operator: '=', value: null };
}

function defaults(op, relation, tables) {
  return {
    op, filters: [firstFilter(relation)], logic: 'and', columns: [],
    table: suggestJoinTable(relation, tables) || '', row: {},
    field: relation.cols[0], mode: 'set', value: null, other: '', column: relation.cols[0], newName: '', joinCondition: '',
  };
}

function sampleValues(relation, column, limit = 5) {
  const seen = new Set();
  const list = [];
  for (const row of relation.rows) {
    const val = row[column];
    if (val === null || val === undefined || seen.has(val)) continue;
    seen.add(val);
    list.push(val);
    if (list.length >= limit) break;
  }
  return list;
}

function FieldNote({ issue, field }) {
  return issue?.field === field && <span class={`builder-field-note ${issue.kind === 'invalid' ? 'is-invalid' : ''}`}>{issue.message}</span>;
}

function Conditions({ config, relation, issue, onChange }) {
  const change = (index, patch) => onChange({ filters: config.filters.map((filter, i) => i === index ? { ...filter, ...patch } : filter) });
  return <div class="builder-conditions">
    <div class="builder-conditions-head">
      <span class="builder-sublabel">Condiciones</span>
      {config.filters.length > 1 && <div class="builder-logic-toggle" role="group" aria-label="Combinar condiciones">
        <button type="button" aria-pressed={config.logic === 'and'} onClick={() => onChange({ logic: 'and' })}>Todas (Y)</button>
        <button type="button" aria-pressed={config.logic === 'or'} onClick={() => onChange({ logic: 'or' })}>Alguna (O)</button>
      </div>}
    </div>
    <div class="space-y-2.5">{config.filters.map((filter, index) => {
      const colType = relation.types[filter.column];
      const samples = sampleValues(relation, filter.column);
      return <div key={index} class="builder-condition-card">
        <div class="condition-row grid gap-2">
          <Field label={config.filters.length > 1 ? `Columna #${index + 1}` : 'Columna'}>
            <select class="field !px-2.5 text-xs" aria-label={`Columna de condición ${index + 1}`} value={filter.column} onChange={e => change(index, firstFilter(relation, e.currentTarget.value))}>
              {relation.cols.map(column => <option key={column} value={column}>{column}</option>)}
            </select>
          </Field>
          <Field label="Operador">
            <select class="field !px-2 text-xs" aria-label={`Operador de condición ${index + 1}`} value={filter.operator} onChange={e => change(index, { operator: e.currentTarget.value })}>
              {comparators.map(([sym, label]) => <option key={sym} value={sym}>{label}</option>)}
            </select>
          </Field>
          <Field label={`Valor (${colType === 'number' ? 'número' : 'texto'})`}>
            <input
              class="field !px-2.5 text-xs"
              aria-label={`Valor de condición ${index + 1}`}
              aria-invalid={issue?.field === `filter-${index}` && issue.kind === 'invalid' || undefined}
              value={filter.value ?? ''}
              placeholder={`Ej.: ${String(samples[0] ?? (colType === 'number' ? 0 : 'texto'))}`}
              onInput={e => change(index, { value: e.currentTarget.value })}
            />
            <FieldNote issue={issue} field={`filter-${index}`}/>
          </Field>
          <button type="button" aria-label={`Quitar condición ${index + 1}`} disabled={config.filters.length === 1} onClick={() => onChange({ filters: config.filters.filter((_, i) => i !== index) })} class="flex items-center justify-center rounded-lg text-muted hover:bg-soft hover:text-ink disabled:opacity-25"><Icon name="close" size={13}/></button>
        </div>
        {samples.length > 0 && <div class="builder-value-chips" aria-label={`Valores sugeridos para ${filter.column}`}>
          <span>Valores:</span>
          {samples.map(sample => {
            const text = String(sample);
            const active = String(filter.value ?? '') === text;
            return <button key={text} type="button" class={active ? 'is-active' : ''} onClick={() => change(index, { value: text })}>{text}</button>;
          })}
        </div>}
      </div>;
    })}</div>
    <Button type="button" variant="ghost" icon="plus" className="mt-2 !min-h-8 !px-2 text-[11.5px]" disabled={config.filters.length >= 8} onClick={() => onChange({ filters: [...config.filters, firstFilter(relation)] })}>Añadir otra condición</Button>
  </div>;
}

export function VisualBuilder({ relation, tables, expression, isExercise, intro, onApply, onShowResult }) {
  const chainList = useRef();
  useEffect(() => {
    if (chainList.current) chainList.current.scrollLeft = chainList.current.scrollWidth;
  }, [relation]);
  const [op, setOp] = useState('select');
  const [config, setConfig] = useState(() => defaults('select', relation, tables));
  useEffect(() => { setConfig(defaults(op, relation, tables)); }, [relation]);

  function chooseOperation(next) {
    setOp(next);
    setConfig(defaults(next, relation, tables));
  }
  function change(patch) { setConfig(current => ({ ...current, ...patch })); }

  const preview = useMemo(() => {
    const issue = builderIssue(config, relation);
    if (issue) return { issue, error: issue.message };
    try { const next = build(expression, config, tables); return { expression: next, result: run(next, tables) }; }
    catch (err) {
      const field = ['union', 'difference', 'intersect', 'divide', 'thetaJoin', 'leftJoin', 'rightJoin', 'fullJoin', 'semiJoin', 'rightSemiJoin', 'antiJoin'].includes(config.op) ? 'other' : config.op === 'join' ? 'table' : null;
      return { error: err.message, semantic: true, issue: { field, kind: 'invalid', message: err.message } };
    }
  }, [expression, config, tables, relation]);

  const [symbol, title, description] = operations[op];
  const tableNames = Object.keys(tables);
  const primaryOps = tableNames.length > 1 ? ['select', 'project', 'join'] : ['select', 'project'];
  const isAdvancedOp = !primaryOps.includes(op);

  const compatible = tableNames.filter(name => {
    const cols = Object.keys(tables[name][0] || {});
    return cols.length === relation.cols.length && cols.every(col => relation.cols.includes(col) && typeof tables[name][0][col] === relation.types[col]);
  });
  const common = relation.cols.filter(column => Object.hasOwn(tables[config.table]?.[0] || {}, column));

  const steps = [];
  for (let node = relation; node; node = node.children[0]) steps.unshift(node);
  const hasSteps = steps.length > 1;

  function operationButtons(ids, primary = false) {
    return <div class={`operation-grid grid gap-2 ${primary ? (ids.length === 3 ? 'is-primary-three' : 'is-primary-two') : 'grid-cols-2 sm:grid-cols-3'}`}>{ids.map(id => {
      const [glyph, name, , tag] = operations[id];
      return <button key={id} type="button" data-op={id} aria-pressed={op === id} aria-controls="operation-form" onClick={() => chooseOperation(id)} class={`builder-op-btn ${op === id ? 'is-active' : ''}`}>
        <span class="builder-op-glyph math" aria-hidden="true">{glyph}</span>
        <span class="builder-op-text">
          <strong>{name}</strong>
          {primary && <small>{tag}</small>}
        </span>
      </button>;
    })}</div>;
  }

  return <div class="visual-builder">
    <section class="query-chain" data-single={!hasSteps} aria-label="Consulta encadenada">
      <div class="flex items-center justify-between gap-2">
        <h3 class="builder-chain-title">{hasSteps ? 'Cadena de tu consulta' : 'Tabla de partida'}</h3>
        {hasSteps && <span class="builder-chain-count">{steps.length - 1} {steps.length === 2 ? 'paso' : 'pasos'}</span>}
      </div>
      <ol ref={chainList} class="query-chain-steps" tabIndex={hasSteps ? 0 : undefined} aria-label={hasSteps ? 'Pasos encadenados, desplázate horizontalmente para recorrerlos' : undefined}>
        {steps.map((step, i) => <li key={i} aria-current={hasSteps && i === steps.length - 1 ? 'step' : undefined}>
          {hasSteps && <span class="query-chain-index">{i}</span>}
          <span class="min-w-0">
            <span class="block break-words font-mono text-[11px] font-semibold text-ink">{step.label}{step.children.length > 1 && <span class="font-sans font-normal text-muted"> · con {step.children[1].label}</span>}</span>
            <span class="text-[10px] text-muted">{step.rows.length} {step.rows.length === 1 ? 'fila' : 'filas'} · {step.cols.length} cols</span>
          </span>
        </li>)}
      </ol>
      {hasSteps && <p class="query-chain-hint text-[10px] text-muted">Desliza para ver los pasos anteriores.</p>}
    </section>

    {!intro && <section class="operation-picker border-b border-line" aria-label="Operaciones disponibles">
      <div class="builder-stage-head">
        <span class="builder-stage-num">1</span>
        <h3>Elige una operación</h3>
      </div>
      {operationButtons(primaryOps, true)}
      <details class="builder-more-ops">
        <summary>
          <span>Más operaciones</span>
          {isAdvancedOp && <span class="builder-more-badge">{symbol} {title}</span>}
        </summary>
        <div class="grid gap-3 pt-2 pb-3">{advancedGroups.map(([group, ids]) => <div key={group}><p class="operation-group-label">{group}</p>{operationButtons(ids)}</div>)}</div>
      </details>
    </section>}

    <form id="operation-form" class="operation-form" onSubmit={event => { event.preventDefault(); if (!preview.error) onApply(preview.expression); }}>
      <div class="builder-stage-head">
        <span class="builder-stage-num">{intro ? '1' : '2'}</span>
        <h3>{intro ? 'Configura el filtro' : 'Configura el paso'}</h3>
      </div>

      <div class="builder-op-banner">
        <span class="builder-op-banner-glyph math" aria-hidden="true">{symbol}</span>
        <div class="min-w-0">
          <h4>{title}</h4>
          <p>{description}</p>
        </div>
      </div>

      {['select', 'delete', 'update'].includes(op) && <Conditions config={config} relation={relation} issue={preview.issue} onChange={change}/>}

      {op === 'project' && <div class="builder-project-box">
        <div class="builder-conditions-head">
          <span class="builder-sublabel">{config.columns.length} de {relation.cols.length} columnas elegidas</span>
          <div class="builder-project-actions">
            <button type="button" onClick={() => change({ columns: [...relation.cols] })}>Todas</button>
            <button type="button" disabled={!config.columns.length} onClick={() => change({ columns: [] })}>Ninguna</button>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          {relation.cols.map(column => {
            const checked = config.columns.includes(column);
            return <label key={column} class={`builder-col-option ${checked ? 'is-checked' : ''}`}>
              <input type="checkbox" class="accent-brand" checked={checked} onChange={e => change({ columns: e.currentTarget.checked ? [...config.columns, column].sort((a, b) => relation.cols.indexOf(a) - relation.cols.indexOf(b)) : config.columns.filter(c => c !== column) })}/>
              <span class="min-w-0 flex-1 break-all font-mono text-[11.5px] font-semibold">{column}</span>
              <small>{relation.types[column] === 'number' ? 'núm' : 'txt'}</small>
            </label>;
          })}
        </div>
        <FieldNote issue={preview.issue} field="columns"/>
      </div>}

      {op === 'join' && <div>
        <Field label="Tabla para conectar">
          <select id="joinTable" class="field" value={config.table} onChange={e => change({ table: e.currentTarget.value })}>
            <option value="">Elige una tabla</option>
            {tableNames.map(name => <option key={name}>{name}</option>)}
          </select>
          <FieldNote issue={preview.issue} field="table"/>
        </Field>
        <div class="mt-3 rounded-xl border border-dashed border-brand/25 bg-soft/50 p-3 text-xs leading-relaxed text-muted">
          {!config.table
            ? 'Elige una tabla que comparta al menos una columna con el resultado actual.'
            : common.length
              ? <>Se conectarán automáticamente por: <strong class="font-mono text-brand">{common.join(', ')}</strong></>
              : 'Estas tablas no comparten columnas: se combinará cada fila con todas las de la otra tabla (producto cartesiano).'}
        </div>
      </div>}

      {['renameRelation', 'renameColumn'].includes(op) && <div class="space-y-3">
        {op === 'renameColumn' && <Field label="Columna actual"><select class="field" value={config.column} onChange={e => change({ column: e.currentTarget.value })}>{relation.cols.map(column => <option key={column}>{column}</option>)}</select></Field>}
        <Field label={op === 'renameRelation' ? 'Alias de la relación' : 'Nuevo nombre de columna'}><input class="field font-mono" value={config.newName} placeholder={op === 'renameRelation' ? 'Ej.: C' : 'Ej.: monto'} onInput={e => change({ newName: e.currentTarget.value })} aria-invalid={preview.issue?.field === 'newName' && preview.issue.kind === 'invalid' || undefined}/><FieldNote issue={preview.issue} field="newName"/></Field>
      </div>}

      {['thetaJoin', 'leftJoin', 'rightJoin', 'fullJoin', 'semiJoin', 'rightSemiJoin', 'antiJoin'].includes(op) && <div class="space-y-3">
        <Field label="Segunda relación"><input class="field font-mono text-xs" value={config.other} onInput={e => change({ other: e.currentTarget.value })} placeholder="Tabla o expresión"/><FieldNote issue={preview.issue} field="other"/></Field>
        <Field label="Condición (opcional para joins naturales)"><input class="field font-mono text-xs" value={config.joinCondition} onInput={e => change({ joinCondition: e.currentTarget.value })} placeholder="Ej.: A.id = B.id"/><FieldNote issue={preview.issue} field="joinCondition"/></Field>
        <p class="text-[11px] text-muted">Si ambas relaciones comparten nombres de columnas, renómbralas antes de escribir una condición explícita.</p>
      </div>}

      {op === 'insert' && <div class="grid grid-cols-2 gap-3">{relation.cols.map(column => <Field key={column} label={`${column} · ${relation.types[column] === 'number' ? 'número' : 'texto'}`}><input class="field text-xs" aria-label={`Valor de ${column}`} aria-invalid={preview.issue?.field === `row-${column}` && preview.issue.kind === 'invalid' || undefined} value={config.row[column] ?? ''} onInput={e => change({ row: { ...config.row, [column]: e.currentTarget.value } })}/><FieldNote issue={preview.issue} field={`row-${column}`}/></Field>)}</div>}

      {op === 'update' && <div class="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
        <Field label="Columna a modificar"><select id="updateField" class="field text-xs" value={config.field} onChange={e => change({ field: e.currentTarget.value, mode: 'set', value: null })}>{relation.cols.map(col => <option key={col}>{col}</option>)}</select></Field>
        <Field label="Tipo de cambio"><select id="updateMode" class="field text-xs" value={config.mode} onChange={e => change({ mode: e.currentTarget.value, value: null })}><option value="set">Sustituir valor</option><option value="add" disabled={relation.types[config.field] !== 'number'}>Sumar cantidad</option></select></Field>
        <Field label={config.mode === 'add' ? 'Cantidad que se suma' : 'Nuevo valor'} className="col-span-2"><input id="updateValue" class="field" aria-invalid={preview.issue?.field === 'value' && preview.issue.kind === 'invalid' || undefined} value={config.value ?? ''} placeholder="Escribe el valor nuevo" onInput={e => change({ value: e.currentTarget.value })}/><FieldNote issue={preview.issue} field="value"/></Field>
      </div>}

      {['union', 'difference', 'intersect', 'divide'].includes(op) && <div class="space-y-3">
        <Field label={op === 'divide' ? 'Elegir una tabla divisora' : 'Elegir una tabla compatible'}><select class="field" value={(op === 'divide' ? tableNames : compatible).includes(config.other) ? config.other : ''} onChange={e => change({ other: e.currentTarget.value })}><option value="">Expresión personalizada…</option>{(op === 'divide' ? tableNames : compatible).map(name => <option key={name}>{name}</option>)}</select></Field>
        <Field label="Segunda relación"><input class="field font-mono text-xs" aria-invalid={preview.issue?.field === 'other' && preview.issue.kind === 'invalid' || undefined} value={config.other} onInput={e => change({ other: e.currentTarget.value })} placeholder={op === 'divide' ? 'π codigoServicio (Servicios)' : "σ ciudad = 'Juarez' (Casa)"}/><FieldNote issue={preview.issue} field="other"/></Field>
        <p class="text-[11px] leading-relaxed text-muted">{op === 'divide' ? 'Las columnas del divisor deben estar en la primera relación. Proyecta las necesarias antes de dividir.' : 'Ambas relaciones necesitan las mismas columnas y tipos.'}</p>
      </div>}

      <div class="builder-preview">
        <div class="builder-stage-head">
          <span class="builder-stage-num">{intro ? '2' : '3'}</span>
          <h3>Vista previa del paso</h3>
          {preview.result && <span class="builder-delta-badge">{relation.rows.length} → {preview.result.rows.length} {preview.result.rows.length === 1 ? 'fila' : 'filas'} · {preview.result.cols.length} cols</span>}
        </div>

        <div role="status" aria-live="polite" class={`builder-step-status ${preview.error ? preview.issue?.kind === 'invalid' ? 'is-invalid' : 'is-incomplete' : preview.result.rows.length === 0 ? 'is-empty' : 'is-ready'}`}>
          <strong>{preview.error ? preview.semantic ? 'Esta operación no se puede aplicar' : preview.issue?.kind === 'invalid' ? 'Revisa este dato' : 'Completa el paso para ver la muestra' : preview.result.rows.length === 0 ? 'Paso válido, pero sin filas coincidentes' : 'Paso listo para añadir'}</strong>
          <span>{preview.error || (preview.result.rows.length === 0 ? 'Revisa la condición si esperabas coincidencias.' : 'Comprueba la expresión y las filas de muestra antes de añadirlo.')}</span>
        </div>

        {preview.expression && <div class="builder-next-expr">
          <span>EXPRESIÓN RESULTANTE</span>
          <code><Expression text={preview.expression} tables={tables}/></code>
        </div>}

        {preview.result && (preview.result.rows.length ? <>
          <div class="builder-preview-table overflow-x-auto">
            <table>
              <thead><tr>{preview.result.cols.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>{preview.result.rows.slice(0, 3).map((row, index) => <tr key={index}>{preview.result.cols.map(column => <td key={column}>{String(row[column] ?? '')}</td>)}</tr>)}</tbody>
            </table>
          </div>
          {preview.result.rows.length > 3 && <p class="mt-1.5 text-[10.5px] text-muted">Mostrando 3 de {preview.result.rows.length} filas.</p>}
        </> : null)}

        <div class="builder-submit-row">
          <Button id="apply" type="submit" variant="primary" disabled={!!preview.error}>Añadir paso <Icon name="plus"/></Button>
          <Button type="button" variant="outline" onClick={onShowResult}>Ejecutar y ver resultado <Icon name="arrow"/></Button>
        </div>
        <p class="mt-2.5 text-[11px] leading-relaxed text-muted">
          {isExercise ? 'Cada «Añadir paso» encadena la operación. Cuando termines, pulsa «Comprobar reto» arriba.' : 'Puedes encadenar varios pasos seguidos o ejecutar para explorar todas las filas.'}
        </p>
      </div>
    </form>

    <details class="builder-current-expr">
      <summary>Expresión acumulada <span class="math text-brand">σ π ⋈</span></summary>
      <pre class="expression max-h-40 overflow-auto px-5 pb-4"><Expression text={expression} tables={tables}/></pre>
    </details>
  </div>;
}
