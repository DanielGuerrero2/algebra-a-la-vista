import { Button, Icon } from './ui.jsx';
import { Editor } from './Editor.jsx';
import { VisualBuilder } from './VisualBuilder.jsx';

export function PanelHeading({ icon, title, titleId, children }) {
  return <header class="panel-heading">
    <span class="panel-symbol"><Icon name={icon} size={18}/></span>
    <h2 id={titleId} class="min-w-0 flex-1 break-words">{title}</h2>
    {children}
  </header>;
}

export function WorkspaceNotice({ notice, id }) {
  return <div id={id} class="workspace-notice" role="status" data-kind={notice?.kind}>
    {notice && <><Icon name={notice.kind === 'success' ? 'check' : 'help'}/><span>{notice.text}</span></>}
  </div>;
}

export function PageBrief({ eyebrow, title, description, actions, children, className = '' }) {
  return <section class={`exercise-brief ${className}`}>
    <div class="min-w-0 flex-1">
      {eyebrow && <p class="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p class="page-brief-description">{description}</p>}
      {children}
    </div>
    {actions && <div class="exercise-actions">{actions}</div>}
  </section>;
}

export function QueryWorkspaceBody({ mode, instanceKey, expression, tables, root, error, focusRequest, intro, isExercise, showExecuteFooter = true, onEdit, onExecute, onApply, onShowEditor }) {
  if (mode === 'code') {
    return <Editor key={instanceKey} expression={expression} tables={tables} executionError={error} focusRequest={focusRequest} isExercise={isExercise} showExecuteFooter={showExecuteFooter} onEdit={onEdit} onExecute={onExecute}/>;
  }
  if (root) {
    return <VisualBuilder key={instanceKey} relation={root} tables={tables} expression={expression} intro={intro} isExercise={isExercise} onApply={onApply} onShowResult={onExecute}/>;
  }
  return <div class="flex min-h-64 flex-col items-center justify-center gap-4 px-6 text-center">
    <p class="text-xs text-muted">{error || 'Ejecuta tu expresión para continuar con los controles visuales.'}</p>
    {onShowEditor && <Button onClick={onShowEditor}>Ir al editor</Button>}
  </div>;
}

export function QueryStatusBar({ id, stale, error, empty = false, resultVisible, root, isExercise, showShortcut = false }) {
  const hasError = !empty && !!error && !stale;
  const text = empty
    ? 'Escribe una consulta para ejecutar'
    : stale
      ? 'Cambios sin ejecutar · pulsa «Ejecutar» para actualizar resultados'
      : error || (resultVisible && root
        ? `Ejecutada · ${root.rows.length} ${root.rows.length === 1 ? 'fila' : 'filas'} · ${root.cols.length} ${root.cols.length === 1 ? 'columna' : 'columnas'}`
        : isExercise ? 'Consulta lista para comprobar o ejecutar' : 'Consulta lista para ejecutar');

  return <div id={id} role="status" class={`workspace-status-bar ${hasError ? 'has-error' : ''}`}>
    <span class={`workspace-status-dot ${empty ? 'is-empty' : stale ? 'is-stale' : hasError ? 'is-error' : 'is-ok'}`}/>
    <span>{text}</span>
    {showShortcut && <span class="workspace-status-shortcut"><kbd>Ctrl</kbd> + <kbd>Enter</kbd></span>}
  </div>;
}

export function EmptyState({ glyph, illustration, tone = 'default', title, description, id, compact = false }) {
  return <div class={`empty-state ${compact ? 'is-compact' : ''} ${tone === 'error' ? 'is-error' : ''}`}>
    {illustration
      ? <img src={illustration} alt="" class="empty-state-art" loading="lazy" decoding="async"/>
      : glyph && <span class="math empty-state-glyph" aria-hidden="true">{glyph}</span>}
    {title && <h3 class="empty-state-title">{title}</h3>}
    {description && <p id={id} role={id ? 'status' : undefined} class="empty-state-copy">{description}</p>}
  </div>;
}

export function RelationListItem({ name, count, countLabel, active = false, columns, onSelect, onRemove }) {
  return <div class={`relation-item ${active ? 'is-active' : ''}`}>
    <div class="relation-item-row">
      <button type="button" data-table={name} aria-current={active ? 'true' : undefined} onClick={() => onSelect(name)}>
        <Icon name="table" size={14}/>
        <span>{name}</span>
        <small>{countLabel ?? count}</small>
      </button>
      {onRemove && <button type="button" class="relation-item-remove" aria-label={`Eliminar tabla ${name}`} title={`Eliminar ${name}`} onClick={() => onRemove(name)}><Icon name="close" size={13}/></button>}
    </div>
    {active && columns?.length > 0 && <div class="relation-item-schema" aria-label={`Columnas de ${name}`}>
      <span class="relation-schema-label">Columnas:</span>
      {columns.map(col => <span key={col} class="relation-col-chip">{col}</span>)}
    </div>}
  </div>;
}

export function StepCards({ steps, variant = 'editorial', label }) {
  return <ol class={`step-cards is-${variant}`} aria-label={label}>
    {steps.map(({ number, icon, title, description }) => <li key={title}>
      <div class="step-card-head">
        {icon && <span class="step-card-icon"><Icon name={icon}/></span>}
        <span class="step-card-num" aria-hidden="true">{number}</span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
    </li>)}
  </ol>;
}
