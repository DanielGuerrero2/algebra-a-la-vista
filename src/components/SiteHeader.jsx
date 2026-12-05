import { BrandIcon } from './BrandIcon.jsx';
import { SiteNavigation } from './SiteNavigation.jsx';
import { Icon } from './ui.jsx';
import { useTheme } from '../hooks/useTheme.js';

export function SiteHeader({ current, className = '', beforeBrand, afterBrand, mainId, inert }) {
  const { isDark, toggleTheme } = useTheme();
  return <>
    <a class="site-skip" href={`#${mainId}`} inert={inert || undefined}>Ir al contenido</a>
    <header inert={inert || undefined} class={`site-header ${className}`}>
      <div class="site-header-identity">
        {beforeBrand}
        <a href="#inicio" class="site-brand" aria-label="Álgebra a la vista, inicio">
          <BrandIcon/>
          <span>Álgebra a la vista</span>
        </a>
        {afterBrand}
      </div>
      <div class="site-header-controls">
        <SiteNavigation current={current}/>
        <button
          type="button"
          class="theme-toggle"
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          aria-pressed={isDark}
          onClick={toggleTheme}
        >
          <Icon name={isDark ? 'sun' : 'moon'} size={16}/>
        </button>
      </div>
    </header>
  </>;
}
