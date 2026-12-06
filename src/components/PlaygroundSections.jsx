import { useState } from 'preact/hooks';
import { Button, Icon, Modal } from './ui.jsx';
import { QueryStatusBar, QueryWorkspaceBody, RelationListItem, StepCards, WorkspaceNotice } from './WorkspaceUI.jsx';
import { Inspector } from './Inspector.jsx';
import { QueryControls } from './QueryControls.jsx';
import { IMPORT_TEMPLATES } from '../core/playground-import.js';

const FORMAT_SNIPPETS = {
  'json-project': `{
  "version": 1,
  "proyecto": "Tienda",
  "tablas": {
    "Clientes": [
      { "id": 1, "nombre": "Ana" }
    ],
    "Pedidos": [
      { "idPedido": 10, "id": 1, "total": 450 }
    ]
  }
}`,
  'txt-group': `proyecto: Biblioteca
descripcion: Libros y autores

Libro = {
  id:number, titulo:string
  1, 'Estructuras'
}
Autor = {
  id, nombre
  10, 'Ana Pérez'
}`,
  'csv-table': `id,nombre,ciudad
1,Ana,Puebla
2,Luis,Mérida`,
};

function downloadTemplate(template) {
  const blob = new Blob([template.content], { type: template.mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = template.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ImportFormatGuide({ compact = false }) {
  return <div class={`playground-format-body ${compact ? 'is-compact' : ''}`}>
    <div class="playground-format-examples">
      {IMPORT_TEMPLATES.map(template => <article key={template.id} class="playground-format-card">
        <div class="playground-format-header">
          <strong>{template.label}</strong>
          <span class={`playground-format-badge ${template.id === 'json-project' ? 'is-primary' : ''}`}>{template.badge}</span>
        </div>
        <p class="playground-format-summary">{template.summary}</p>
        <pre><code>{FORMAT_SNIPPETS[template.id] || template.content}</code></pre>
        <button type="button" class="playground-template-btn" onClick={() => downloadTemplate(template)}>
          <Icon name="download" size={13}/> Descargar {template.filename}
        </button>
      </article>)}
    </div>
    <ul class="playground-format-rules">
      <li><strong>Compatibilidad:</strong> también se aceptan JSON de arreglo simple (<code>[{'{"id":1}'}]</code>) y TXT con <code>group:</code>.</li>
      <li><strong>Nombres y tipos:</strong> usa letras, números y <code>_</code>; cada columna debe mantener un solo tipo (número o texto) sin celdas vacías.</li>
      <li><strong>Límites:</strong> hasta 2 MB por archivo y 20 000 filas por tabla.</li>
    </ul>
  </div>;
}

const playgroundSteps = [
  { number: '01', title: 'Carga tus datos', description: <>Sube archivos <code>.csv</code>, <code>.json</code> o <code>.txt</code> en tu proyecto.</> },
  { number: '02', title: 'Construye consultas', description: 'Combina pasos visuales o escribe símbolos en varias pestañas.' },
  { number: '03', title: 'Explora y exporta', description: 'Inspecciona cada paso intermedio y descarga el resultado en CSV.' },
];

export function PlaygroundProjects({ projects, onCreate, onSelect, onRename, onRemove }) {
  const [formMode, setFormMode] = useState(null);
  const [draft, setDraft] = useState('');
  const [issue, setIssue] = useState('');
  const active = projects.projects.find(project => project.id === projects.activeId);
  function openForm(mode) {
    setFormMode(mode);
    setDraft(mode === 'rename' ? active.name : '');
    setIssue('');
  }
  function save(event) {
    event.preventDefault();
    const name = draft.trim();
    if (!name) { setIssue('Escribe un nombre para el proyecto.'); return; }
    if (projects.projects.some(project => project.id !== (formMode === 'rename' ? active.id : null) && project.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setIssue('Ya existe un proyecto con ese nombre.');
      return;
    }
    const saved = formMode === 'create' ? onCreate(name) : onRename(active.id, name);
    if (saved) setFormMode(null);
  }
  return <section class="playground-projects" aria-label="Proyectos">
    <div class="playground-project-heading">
      <span>1 · PROYECTOS <small>{projects.projects.length}</small></span>
      {formMode === null && <button type="button" onClick={() => openForm('create')}><Icon name="plus" size={14}/> Nuevo</button>}
    </div>
    {formMode === null ? <>
      <label class="sr-only" for="playground-project-select">Proyecto activo</label>
      <select id="playground-project-select" value={projects.activeId} onChange={event => onSelect(Number(event.currentTarget.value))}>
        {projects.projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
      </select>
      <div class="playground-project-meta">
        <span>{Object.keys(active.tables).length} {Object.keys(active.tables).length === 1 ? 'tabla' : 'tablas'} · {active.queries.tabs.length} {active.queries.tabs.length === 1 ? 'consulta' : 'consultas'}</span>
        <div class="playground-project-actions">
          <button type="button" aria-label="Renombrar proyecto" title="Renombrar proyecto" onClick={() => openForm('rename')}><Icon name="edit" size={15}/></button>
          <button type="button" aria-label="Eliminar proyecto" title="Eliminar proyecto" disabled={projects.projects.length === 1} onClick={onRemove}><Icon name="trash" size={15}/></button>
        </div>
      </div>
    </> : <form class="playground-project-form" onSubmit={save}>
      <label for="playground-project-name">{formMode === 'create' ? 'Nombre del nuevo proyecto' : 'Cambiar nombre'}</label>
      <input id="playground-project-name" value={draft} maxLength={60} placeholder="Ej. Base de mascotas" aria-invalid={!!issue} aria-describedby={issue ? 'playground-project-issue' : undefined} onInput={event => { setDraft(event.currentTarget.value); setIssue(''); }} onKeyDown={event => { if (event.key === 'Escape') setFormMode(null); }} autoFocus/>
      {issue && <p id="playground-project-issue" role="alert">{issue}</p>}
      <div class="playground-project-form-actions"><button type="button" onClick={() => setFormMode(null)}>Cancelar</button><button type="submit">{formMode === 'create' ? 'Crear proyecto' : 'Guardar'}</button></div>
    </form>}
  </section>;
}

export function PlaygroundTables({ tables, source, importNotice, onImport, onDropFiles, onLoadExample, onSelect, onRemove }) {
  const [dragging, setDragging] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const names = Object.keys(tables);

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer?.files?.length) onDropFiles?.(event.dataTransfer.files);
  }

  return <aside
    class={`playground-tables ${dragging ? 'is-dragging' : ''}`}
    aria-labelledby="playground-tables-title"
    onDragOver={event => { event.preventDefault(); setDragging(true); }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
    onDrop={handleDrop}
  >
    <div class="playground-sidebar-heading">
      <div>
        <h2 id="playground-tables-title">2 · Tablas <span>{names.length}</span></h2>
        <p class="playground-sidebar-subtitle">{names.length ? 'Elige una tabla como punto de partida.' : 'Carga archivos para empezar.'}</p>
      </div>
      <Button variant="outline" icon="plus" onClick={onImport}>Importar</Button>
    </div>
    <WorkspaceNotice id="playground-import-feedback" notice={importNotice}/>
    <div class="playground-table-list">
      {names.map(name => {
        const rows = tables[name];
        const cols = rows[0] ? Object.keys(rows[0]) : [];
        return <RelationListItem
          key={name}
          name={name}
          count={rows.length}
          countLabel={`${rows.length} ${rows.length === 1 ? 'fila' : 'filas'}`}
          active={source === name}
          columns={cols}
          onSelect={onSelect}
          onRemove={onRemove}
        />;
      })}
      {!names.length && <div class="playground-empty-tables">
        <p>Este proyecto aún no tiene tablas.</p>
        <p>Arrastra un archivo aquí o carga el ejemplo rápido.</p>
        {onLoadExample && <button type="button" class="playground-inline-link" onClick={onLoadExample}>Probar con tabla Casa →</button>}
      </div>}
    </div>
    <details class="playground-sidebar-help">
      <summary>Formatos y plantillas</summary>
      <p><strong>JSON:</strong> proyecto multi-tabla (<code>tablas</code>) o arreglo simple. <strong>TXT:</strong> varias tablas con <code>proyecto:</code> o <code>group:</code>. <strong>CSV:</strong> una tabla (<code>,</code> o <code>;</code>).</p>
      <p>Máximo 2 MB por archivo y 20 000 filas por tabla. Tu trabajo se guarda automáticamente en este navegador.</p>
      <button type="button" class="playground-help-trigger" onClick={() => setShowGuide(true)}>
        <Icon name="book" size={13}/> Ver estructura y plantillas
      </button>
    </details>
    {showGuide && <Modal title="Estructura de archivos y plantillas" onClose={() => setShowGuide(false)}>
      <ImportFormatGuide/>
    </Modal>}
  </aside>;
}

export function PlaygroundQuery({ tables, queries, work, mode, root, stale, error, onAddQuery, onSelectQuery, onCloseQuery, onModeChange, onUndo, onRedo, onEdit, onExecute, onApply, onImport, onDropFiles, onLoadExample }) {
  const [dragging, setDragging] = useState(false);
  const names = Object.keys(tables);

  function navigateTabs(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    onSelectQuery(queries.tabs[next].id);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer?.files?.length) onDropFiles?.(event.dataTransfer.files);
  }

  return <section class="playground-query" aria-label="Editor de consultas">
    <div class="playground-tab-strip">
      <span class="playground-strip-label" aria-hidden="true">3 · CONSULTAS</span>
      <div class="playground-query-title" role="tablist" aria-label="Consultas" onKeyDown={navigateTabs}>
        {queries.tabs.map(tab => <div role="presentation" class={`playground-tab ${tab.id === queries.activeId ? 'is-active' : ''}`} key={tab.id}>
          <button type="button" role="tab" id={`playground-tab-${tab.id}`} aria-selected={tab.id === queries.activeId} aria-controls="playground-query-panel" tabIndex={tab.id === queries.activeId ? 0 : -1} onClick={() => onSelectQuery(tab.id)}>
            <span>Consulta {tab.id}</span>
            <small>{tab.work.source || 'Sin tabla'}</small>
          </button>
          {queries.tabs.length > 1 && <button type="button" class="playground-tab-close" aria-label={`Cerrar consulta ${tab.id}`} title={`Cerrar consulta ${tab.id}`} onClick={() => onCloseQuery(tab.id)}><Icon name="close" size={12}/></button>}
        </div>)}
      </div>
      <button type="button" class="playground-add-query" onClick={onAddQuery}><Icon name="plus" size={14}/><span>Nueva</span></button>
    </div>

    {names.length > 0 && <div class="playground-toolbar">
      <QueryControls mode={mode} onModeChange={onModeChange} onUndo={onUndo} onRedo={onRedo} work={work} stale={stale}>
        <Button variant="primary" icon="play" onClick={onExecute} disabled={!work.expression.trim()}>Ejecutar</Button>
      </QueryControls>
    </div>}

    {names.length ? <>
      <div id="playground-query-panel" role="tabpanel" aria-labelledby={`playground-tab-${queries.activeId}`} class="playground-editor-body query-panel">
        <QueryWorkspaceBody
          mode={mode}
          instanceKey={queries.activeId}
          expression={work.expression}
          tables={tables}
          root={root}
          error={stale ? null : error}
          isExercise={false}
          showExecuteFooter={false}
          onEdit={onEdit}
          onExecute={onExecute}
          onApply={onApply}
        />
      </div>
      <QueryStatusBar stale={stale} error={error} empty={!work.expression.trim()} resultVisible={work.resultVisible} root={root} isExercise={false} showShortcut={mode === 'code'}/>
    </> : <div
      id="playground-query-panel"
      role="tabpanel"
      aria-labelledby={`playground-tab-${queries.activeId}`}
      class={`playground-empty-editor ${dragging ? 'is-dragging' : ''}`}
      onDragOver={event => { event.preventDefault(); setDragging(true); }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
      onDrop={handleDrop}
    >
      <div class="playground-empty-card">
        <div class="playground-empty-glyphs" aria-hidden="true">
          <span class="math">σ</span>
          <span class="math">π</span>
          <span class="math">⋈</span>
        </div>
        <p class="eyebrow">ESPACIO DE PRUEBAS LIBRE</p>
        <h2>Consulta tus propias tablas</h2>
        <p>Importa o arrastra archivos con tus datos para experimentar con álgebra relacional, o abre una tabla de ejemplo en un clic.</p>
        <div class="playground-empty-actions">
          <Button variant="primary" icon="plus" onClick={onImport}>Importar archivos</Button>
          <Button variant="outline" icon="table" onClick={onLoadExample}>Cargar tabla de ejemplo</Button>
        </div>

        <StepCards steps={playgroundSteps} variant="compact" label="Cómo usar el Playground"/>

        <details class="playground-format-guide">
          <summary>¿Cómo estructurar tus archivos? Ver formatos y descargar plantillas</summary>
          <ImportFormatGuide compact/>
        </details>
      </div>
    </div>}
  </section>;
}

export function PlaygroundResults({ work, root, stale, error, notice, hasTables = true }) {
  return <section id="playground-results" class="playground-results" tabIndex={-1} aria-label="Resultados de la consulta">
    <WorkspaceNotice notice={notice}/>
    <Inspector root={work.resultVisible ? root : null} stale={stale} error={work.resultVisible ? error : null} pendingText={hasTables ? 'Pulsa «Ejecutar» para ver las filas y recorrer los pasos de tu consulta.' : 'Las filas aparecerán aquí cuando importes una tabla y ejecutes una consulta.'}/>
  </section>;
}
