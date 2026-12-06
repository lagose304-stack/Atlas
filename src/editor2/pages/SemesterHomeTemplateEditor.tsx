import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import EndOfSemesterHome from '../../pages/home/EndOfSemesterHome';
import { readSemesterHomeContent, saveSemesterHomeContent, type SemesterPlateSlot } from '../../pages/home/semesterHomeContent';
import AtlasPhotoPicker from '../components/AtlasPhotoPicker';
import { workspacePath } from '../services/pageIndex';
import '../../styles/home.css';
import '../styles/semester-template-editor.css';

export default function SemesterHomeTemplateEditor() {
  const [content, setContent] = useState(readSemesterHomeContent);
  const [saveError, setSaveError] = useState<SemesterPlateSlot | null>(null);

  function selectPlate(slot: SemesterPlateSlot, url: string, label: string, title: string) {
    const next = {
      ...readSemesterHomeContent(),
      [`${slot}Image`]: url,
      [`${slot}Title`]: title,
      [`${slot}Label`]: label,
    };
    try {
      saveSemesterHomeContent(next);
      setContent(next);
      setSaveError(null);
    } catch {
      setSaveError(slot);
    }
  }

  function renderPlateControl(slot: SemesterPlateSlot, number?: string) {
    const title = number ? `lámina ${number}` : 'lámina';
    const label = content[`${slot}Image`] ? `Cambiar ${title}` : `Elegir ${title} del Atlas`;
    return (
      <div className="e2-semester-template__plate-control">
        <AtlasPhotoPicker label={label} onSelect={(url, plateLabel, subtopic) => selectPlate(slot, url, plateLabel, subtopic)} />
        {saveError === slot && <p role="alert">No se pudo guardar la lámina en este navegador.</p>}
      </div>
    );
  }

  return (
    <div className="atlas-home-page editor2-scope e2-semester-template">
      <Header />
      <main className="atlas-home-main atlas-home-main--code public-editor-main has-editor-content">
        <div className="e2-studio-header e2-semester-template__toolbar">
          <Link className="e2-button e2-button--quiet" to={workspacePath('home')}>
            <ArrowLeft size={16} aria-hidden="true" /> Versiones de Inicio
          </Link>
          <nav className="e2-semester-template__sections" aria-label="Secciones de la plantilla">
            <a className="e2-button e2-button--quiet" href="#portada-fin-semestre">Portada</a>
            <a className="e2-button e2-button--quiet" href="#laminas-del-atlas">Láminas</a>
            <a className="e2-button e2-button--quiet" href="#nota-del-laboratorio">Nota del laboratorio</a>
            <a className="e2-button e2-button--quiet" href="#despedida-del-semestre">Despedida</a>
          </nav>
        </div>
        <EndOfSemesterHome content={content} renderPlateControl={renderPlateControl} />
      </main>
      <Footer />
    </div>
  );
}
