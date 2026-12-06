import { useEffect, useState } from 'preact/hooks';
import { Button, Icon, Modal } from '../components/ui.jsx';
import { useWorkspace } from '../hooks/useWorkspace.js';
import { Sidebar } from '../components/Sidebar.jsx';
import { DataTable } from '../components/DataTable.jsx';
import { run } from '../core/engine.js';
import { VisualGuide } from '../components/VisualGuide.jsx';
import { WorkspaceNotice } from '../components/WorkspaceUI.jsx';
import { SiteHeader } from '../components/SiteHeader.jsx';
import { ExerciseBrief, LabQueryPanel, LabResultPanel } from '../components/LabSections.jsx';
import '../workspace.css';

export function LabPage() {
  const [mode, setMode] = useState('visual');
  const w = useWorkspace(mode);
  const checkNotice = w.notice?.source === 'check' ? w.notice : null;
  const [mobileView, setMobileView] = useState('query');
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState(null);
  const [editorFocusRequest, setEditorFocusRequest] = useState(0);
  useEffect(() => setMobileView('query'), [w.location]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeDrawer = () => { if (desktop.matches) setMenu(false); };
    desktop.addEventListener('change', closeDrawer);
    return () => desktop.removeEventListener('change', closeDrawer);
  }, []);

  function switchMode(next) {
    if (next === mode) return;
    w.clearFeedback();
    setMode(next);
  }
  function showPanel(next) {
    setMobileView(next);
    if (window.matchMedia('(min-width: 1280px)').matches) return;
    requestAnimationFrame(() => {
      const panel = document.getElementById(next === 'query' ? 'query-panel' : 'result-panel');
      panel?.scrollIntoView({ block: 'start' });
      panel?.focus({ preventScroll: true });
    });
  }
  function showResult() { if (w.execute()) showPanel('result'); }
  function checkExercise() {
    if (w.check()) {
      import('canvas-confetti').then(({ default: confetti }) => {
        confetti({ particleCount: 110, spread: 85, startVelocity: 38, origin: { y: 0.3 }, colors: ['#156348', '#2d8662', '#f5d77a', '#c99a3a', '#c5e6d2', '#fffef9'], zIndex: 60, disableForReducedMotion: true });
      });
    }
    showPanel('result');
  }
  function source(name) { w.action('source', { source: name }); setModal(null); }
  function loadGuideExample(expression) {
    w.edit(expression, 'code');
    setMode('code');
    setModal(null);
    setMobileView('query');
    setEditorFocusRequest(current => current + 1);
  }

  return <div class="lab-shell relative flex min-h-dvh flex-col bg-canvas">
    <SiteHeader current="laboratorio" mainId="workspace" className="lab-header workspace-header sticky top-0 z-30" inert={menu} beforeBrand={<Button variant="ghost" aria-label="Abrir navegación" aria-controls="lab-navigation" aria-expanded={menu} className="lg:hidden" onClick={() => setMenu(true)}><Icon name="menu"/></Button>} afterBrand={<span class="site-context lab-header-dataset">{w.data.title}</span>}/>
    <div class="flex flex-1 items-start">
      <Sidebar workspace={w} open={menu} onClose={() => setMenu(false)} onInspect={name => setModal({ type: 'table', name })}/>
      <main id="workspace" tabIndex={-1} inert={menu || undefined} class="lab-workspace min-w-0 flex-1 px-4 py-5 sm:px-5 2xl:px-8 2xl:py-7">
        <div class="mx-auto max-w-[1480px]">
          <ExerciseBrief workspace={w} onSolution={w.solution} onCheck={checkExercise} onGuide={() => setModal({ type: 'help' })}/>
          <WorkspaceNotice id="feedback" notice={checkNotice ? null : w.notice}/>
          <div class="workspace-switch mb-4 flex gap-1 rounded-lg border border-line bg-paper p-1 xl:hidden" role="group" aria-label="Panel visible"><button aria-pressed={mobileView === 'query'} aria-controls="query-panel" class={`flex-1 rounded-md py-2 text-xs ${mobileView === 'query' ? 'bg-primary text-primary-foreground' : 'text-muted'}`} onClick={() => showPanel('query')}>Consulta</button><button aria-pressed={mobileView === 'result'} aria-controls="result-panel" class={`flex-1 rounded-md py-2 text-xs ${mobileView === 'result' ? 'bg-primary text-primary-foreground' : 'text-muted'}`} onClick={() => showPanel('result')}>Resultados {w.work.resultVisible && w.root && <span class="ml-1 text-[11px]">({w.root.rows.length})</span>}</button></div>
          <div class="workspace-grid grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] 2xl:gap-5">
            <LabQueryPanel workspace={w} mode={mode} mobileView={mobileView} editorFocusRequest={editorFocusRequest} onModeChange={switchMode} onShowResult={showResult} onShowEditor={() => setMode('code')}/>
            <LabResultPanel workspace={w} mobileView={mobileView} notice={checkNotice}/>
          </div>
          <footer class="mt-5 flex flex-wrap items-center justify-between gap-3 pb-2 text-[11px] text-muted"><span class="flex items-center gap-1.5"><Icon name="check" size={12}/>{w.storageOk ? 'Trabajo guardado en este navegador' : 'Guardado no disponible; el trabajo se mantiene en esta sesión'}</span>{w.task && <Button variant="ghost" className="text-[11px]" onClick={w.nextExercise}>Siguiente ejercicio <Icon name="arrow" size={13}/></Button>}<p class="w-full pt-2 text-center text-[11px] text-muted">Semántica de conjuntos · Sin filas duplicadas · La base original no se modifica</p></footer>
        </div>
      </main>
    </div>
    {modal?.type === 'help' && <Modal title="Guía visual del laboratorio" subtitle={`Base activa: ${w.data.title}`} size="wide" onClose={() => setModal(null)}><VisualGuide data={w.data} dataset={w.location.dataset} variant="modal" onLoadExample={loadGuideExample}/></Modal>}
    {modal?.type === 'table' && <Modal title={`${modal.name} · base original`} onClose={() => setModal(null)} footer={<Button variant="primary" onClick={() => { source(modal.name); setMenu(false); }}>Usar como tabla inicial <Icon name="arrow"/></Button>}><DataTable relation={run(modal.name, w.data.relations)} compact/></Modal>}
  </div>;
}
