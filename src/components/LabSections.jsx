import { TASKS } from '../data/tasks.js';
import { Button } from './ui.jsx';
import { QueryControls } from './QueryControls.jsx';
import { PageBrief, PanelHeading, QueryStatusBar, QueryWorkspaceBody, WorkspaceNotice } from './WorkspaceUI.jsx';
import { Inspector } from './Inspector.jsx';

export function ExerciseBrief({ workspace: w, onSolution, onCheck, onGuide }) {
  return <PageBrief
    className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between"
    eyebrow={w.task ? `EJERCICIO ${w.location.exercise + 1} DE ${w.data.exercises.length}` : 'PRÁCTICA LIBRE'}
    title={w.task ? w.task.title.replace(/^\d+\s/, '') : 'Construye una consulta'}
    description={w.task ? TASKS[w.location.dataset][w.location.exercise] : 'Elige una tabla, transforma sus datos y descubre qué ocurre en cada paso.'}
    actions={<>
      <div class="exercise-help" role="group" aria-label="Ayuda">
        {w.task && <>
          <Button variant="ghost" onClick={w.hint}>Pista</Button>
          <Button variant="ghost" onClick={onSolution}>Solución</Button>
        </>}
        <Button variant="ghost" onClick={onGuide}>Guía visual</Button>
      </div>
      {w.task && <Button id="check" variant="primary" icon="check" onClick={onCheck}>Comprobar reto</Button>}
    </>}
  />;
}

export function LabQueryPanel({ workspace: w, mode, mobileView, editorFocusRequest, intro, onModeChange, onShowResult, onShowEditor }) {
  return <section id="query-panel" tabIndex={-1} class={`query-panel panel min-w-0 ${mobileView === 'query' ? '' : 'hidden xl:block'}`} aria-label="Constructor de consultas">
    <PanelHeading icon="code" title="Construye tu consulta"/>
    <QueryControls mode={mode} onModeChange={onModeChange} onUndo={() => w.action('undo')} onRedo={() => w.action('redo')} work={w.work} stale={w.stale}/>
    <QueryWorkspaceBody
      mode={mode}
      instanceKey={`${w.location ? `${w.location.dataset}:${w.location.exercise}` : 'intro'}:${mode}`}
      expression={w.work.expression}
      tables={w.data.relations}
      root={w.root}
      error={w.error}
      focusRequest={editorFocusRequest}
      intro={intro}
      isExercise={!!w.task}
      onEdit={w.edit}
      onExecute={onShowResult}
      onApply={expression => w.execute(expression, false)}
      onShowEditor={onShowEditor}
    />
    <QueryStatusBar id="status" stale={w.stale} error={w.error} empty={!w.work.expression.trim()} resultVisible={w.work.resultVisible} root={w.root} isExercise={!!w.task}/>
  </section>;
}

export function LabResultPanel({ workspace: w, mobileView, notice }) {
  return <div id="result-panel" tabIndex={-1} class={`result-panel min-w-0 ${mobileView === 'result' ? '' : 'hidden xl:block'}`}>
    <WorkspaceNotice id="check-feedback" notice={notice}/>
    <Inspector root={w.work.resultVisible ? w.root : null} pendingText={w.task ? 'Pulsa «Ejecutar» para ver las filas o «Comprobar reto» para validar tu respuesta.' : undefined} stale={w.stale} error={w.work.resultVisible ? w.error : null} comparison={w.work.resultVisible ? w.comparison : null} explanation={w.work.resultVisible && !w.stale ? notice?.explanation : null}/>
  </div>;
}
