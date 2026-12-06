import { useEffect } from 'react';
import { ArrowLeft, Eye, Pencil } from 'lucide-react';
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer';
import Header from '../../components/Header';
import { activeHomeVersionId, homeVersionEditPath, homeVersionPreviewPath, homeVersions } from '../../pages/home/versions';
import { EDITOR2_HOME_PATH, rememberPage } from '../services/pageIndex';
import '../styles/semester-template-editor.css';

export default function HomeCodeVersions() {
  useEffect(() => { rememberPage('home'); }, []);

  return (
    <div className="editor2-scope">
      <Header />
      <main className="e2-main e2-workspace-main">
        <div className="e2-workspace-page">
          <header className="e2-studio-header">
            <div className="e2-studio-header__left">
              <Link className="e2-button e2-button--quiet e2-studio-header__back" to={EDITOR2_HOME_PATH}>
                <ArrowLeft size={16} aria-hidden="true" /> Ver índice
              </Link>
              <div className="e2-studio-header__title-row"><h1>Versiones de Inicio</h1></div>
            </div>
          </header>

          <ul className="e2-home-versions" aria-label="Portadas hechas en código">
            {homeVersions.map((version) => (
              <li className="e2-version-item e2-home-version" key={version.id}>
                <div className="e2-version-item__meta">
                  <div className="e2-version-item__top">
                    <h2>{version.title}</h2>
                    {version.id === activeHomeVersionId && <span className="e2-version-item__badge">Predeterminada</span>}
                  </div>
                  <p className="e2-version-item__label">{version.description}</p>
                </div>
                <div className="e2-version-item__actions e2-home-version__actions">
                  <Link className="e2-button e2-button--quiet" to={homeVersionPreviewPath(version.id)} aria-label={`Vista previa de ${version.title}`}>
                    <Eye size={16} aria-hidden="true" /> Vista previa
                  </Link>
                  <Link className="e2-button" to={homeVersionEditPath(version.id)} aria-label={`Editar ${version.title}`}>
                    <Pencil size={16} aria-hidden="true" /> Editar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
}
