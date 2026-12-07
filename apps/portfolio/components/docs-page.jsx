import CopyCode from './copy-code'
import AirLogo from './air-logo'
import AirLanding from './air-landing'
import { navigation } from '../lib/docs'
import manifest from '../../../package.json'

function Sidebar({ active }) {
  return (
    <aside className="air-sidebar">
      <div className="air-sidebar-inner">
        <AirLogo />
        <nav aria-label="Documentation">
          {navigation.map(group => (
            <div className="air-nav-group" key={group.title}>
              {group.title !== 'Guide' && <h2>{group.title}</h2>}
              {group.items.map(([label, url]) => (
                <a key={url} href={url} aria-current={active === url ? 'page' : undefined}>{label}</a>
              ))}
            </div>
          ))}
        </nav>
        <div className="air-sidebar-footer">
          <a href="https://github.com/sudoKrishna/air">GitHub <span>v{manifest.version}</span></a>
        </div>
      </div>
    </aside>
  )
}

export default function DocsPage({ page, active, isOverview = false }) {
  return (
    <div className={isOverview ? "air-docs air-docs-home" : "air-docs"}>
      <Sidebar active={active} />
      <main className="air-main">
        {!isOverview && (
          <div className="air-doc-header">
            <div className="air-kicker">Air documentation</div>
            <a href="/portfolio" className="air-playground">Open playground</a>
          </div>
        )}
        {isOverview ? <AirLanding page={page} /> : (
          <article className="air-article">
            <header>
              <h1>{page.title}</h1>
              <p className="air-intro">{page.description}</p>
            </header>
            <div className="air-sections">
              {page.sections.map(section => (
                <section key={section.heading}>
                  <h2>{section.heading}</h2>
                  <p>{section.text}</p>
                  {section.code && <CopyCode code={section.code} />}
                  {section.link && <a className="air-text-link" href={section.link[1]}>{section.link[0]}</a>}
                </section>
              ))}
            </div>
          </article>
        )}
      </main>
    </div>
  )
}
