import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { LandingPage } from './pages/LandingPage.jsx';
import './styles.css';

const destinations = {
  '': '#landing-main',
  '#': '#landing-main',
  '#inicio': '#landing-main',
  '#primera-consulta': '#first-query-main',
  '#laboratorio': '#workspace',
  '#playground': '#playground-main',
};

const pageLoaders = {
  '#primera-consulta': () => import('./pages/FirstQueryPage.jsx').then(m => m.FirstQueryPage),
  '#laboratorio': () => import('./pages/LabPage.jsx').then(m => m.LabPage),
  '#playground': () => import('./pages/PlaygroundPage.jsx').then(m => m.PlaygroundPage),
};

const loadedPages = {};

function AsyncPage({ route }) {
  const [Component, setComponent] = useState(() => loadedPages[route] || null);
  useEffect(() => {
    if (loadedPages[route]) {
      setComponent(() => loadedPages[route]);
      return;
    }
    let active = true;
    setComponent(null);
    pageLoaders[route]().then(Page => {
      loadedPages[route] = Page;
      if (active) setComponent(() => Page);
    });
    return () => { active = false; };
  }, [route]);
  if (!Component) {
    return <main class="min-h-dvh grid place-items-center bg-canvas text-sm text-muted" aria-busy="true">Cargando espacio de trabajo…</main>;
  }
  return <Component/>;
}

function Site() {
  const [page, setPage] = useState(location.hash);
  useEffect(() => {
    function navigate() {
      const hash = location.hash;
      if (hash === '#guia' || hash === '#operaciones') {
        setPage('#inicio');
        requestAnimationFrame(() => {
          const section = document.getElementById(hash.slice(1));
          section?.scrollIntoView();
          section?.focus({ preventScroll: true });
        });
        return;
      }
      const destination = destinations[hash];
      if (!Object.hasOwn(destinations, hash)) return;
      setPage(hash);
      window.scrollTo(0, 0);
      requestAnimationFrame(() => document.querySelector(destination)?.focus({ preventScroll: true }));
    }
    window.addEventListener('hashchange', navigate);
    if (location.hash === '#guia' || location.hash === '#operaciones') navigate();
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  if (Object.hasOwn(pageLoaders, page)) return <AsyncPage route={page}/>;
  return <LandingPage/>;
}

render(<Site/>, document.getElementById('app'));
