import { useEffect, useRef, useState } from 'preact/hooks';
import datasets from '../data/datasets.json';
import { run } from '../core/engine.js';
import { SiteHeader } from '../components/SiteHeader.jsx';
import { LandingHero, LandingDemo, LandingGuide, LandingMethod, LandingFooter } from '../components/LandingSections.jsx';
import '../landing.css';

const heroRows = datasets[0].relations.Casa.slice(0, 5).map(({ numCasa, ciudad, precio }) => ({ numCasa, ciudad, precio }));

export function LandingPage() {
  const [minimum, setMinimum] = useState(1000000);
  const rootRef = useRef(null);
  const exerciseTotal = datasets.reduce((total, dataset) => total + dataset.exercises.length, 0);
  const expression = `π ciudad, precio (σ precio > ${minimum} (Casa))`;
  const result = run(expression, datasets[0].relations);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const targets = [...root.querySelectorAll('.landing-reveal')];
    if (!targets.length) return;

    root.classList.add('has-reveal');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    targets.forEach(target => observer.observe(target));
    return () => {
      observer.disconnect();
      root.classList.remove('has-reveal');
    };
  }, []);

  return <div ref={rootRef} class="landing">
    <SiteHeader current="inicio" mainId="landing-main" className="workspace-header sticky top-0 z-30"/>
    <main id="landing-main" tabIndex={-1}>
      <LandingHero exerciseTotal={exerciseTotal} datasetTotal={datasets.length} filterRows={heroRows}/>
      <LandingDemo minimum={minimum} onMinimumChange={setMinimum} expression={expression} result={result}/>
      <LandingGuide data={datasets[0]}/>
      <LandingMethod/>
    </main>
    <LandingFooter/>
  </div>;
}
