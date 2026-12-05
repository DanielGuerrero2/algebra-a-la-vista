import { useEffect, useId, useRef } from 'preact/hooks';
import { Button as ShadcnButton } from './ui/button.jsx';

const paths = {
  play: 'm9 5 11 7-11 7V5Z', check: 'm5 12 4 4L19 6', arrow: 'M5 12h14m-5-5 5 5-5 5',
  undo: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12', redo: 'm15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5', close: 'm6 6 12 12M6 18 18 6',
  menu: 'M4 6h16M4 12h16M4 18h16', table: 'M3 4h18v16H3V4Zm0 5h18M9 9v11',
  help: 'M9 8a3 3 0 1 1 5 2c-1 1-2 1-2 4m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  plus: 'M12 5v14M5 12h14', reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 8',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4L16.5 3.5Z',
  trash: 'M4 7h16M10 7V4h4v3m4 0-1 13H7L6 7m4 4v5m4-5v5',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
  book: 'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3V4Zm9 2v16',
  sun: 'M12 3v2m0 14v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M3 12h2m14 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z',
};
export function Icon({ name, size = 16, className = '' }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" class={className}><path d={paths[name] || paths.arrow}/></svg>;
}
export function Button({ children, variant = 'default', className = '', icon, ...props }) {
  return <ShadcnButton variant={variant === 'primary' ? 'default' : variant === 'default' ? 'outline' : variant} className={`btn ${className}`} {...props}>{icon && <Icon name={icon}/>} {children}</ShadcnButton>;
}
export function Field({ label, children, className = '' }) {
  return <label class={`flex min-w-0 flex-col gap-1.5 text-xs text-muted ${className}`}><span>{label}</span>{children}</label>;
}
export function Modal({ title, subtitle = null, size = 'default', children, onClose, footer }) {
  const ref = useRef();
  const titleId = useId();
  useEffect(() => { ref.current.showModal(); }, []);
  const widthClass = size === 'wide' ? 'w-[min(1040px,95vw)] modal-wide' : 'w-[min(780px,94vw)]';
  return <dialog ref={ref} aria-labelledby={titleId} onClose={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} class={`modal m-auto ${widthClass} rounded-[22px] border border-line/90 bg-paper p-0 text-ink shadow-2xl backdrop:bg-[#0e2f24]/30 backdrop:backdrop-blur-[3px]`}>
    <div class="flex items-center justify-between gap-4 border-b border-line/75 bg-paper px-6 py-4 sm:px-7"><div class="min-w-0"><h2 id={titleId} class="font-display text-lg font-bold tracking-tight text-ink sm:text-xl">{title}</h2>{subtitle && <p class="mt-0.5 text-xs font-medium text-muted">{subtitle}</p>}</div><Button variant="ghost" aria-label="Cerrar ventana" onClick={onClose}><Icon name="close"/></Button></div>
    <div class="max-h-[80vh] overflow-auto bg-canvas p-5 sm:p-7">{children}</div>
    {footer && <div class="border-t border-line/75 bg-paper px-6 py-4 sm:px-7">{footer}</div>}
  </dialog>;
}
