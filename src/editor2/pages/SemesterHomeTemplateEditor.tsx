import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import EndOfSemesterHome from '../../pages/home/EndOfSemesterHome';
import {
  hasPendingSemesterSelection, normalizeSemesterHomeContent, readSemesterHomeContent, saveSemesterHomeContent,
  semesterGallerySlots, semesterTemplatePageKey, type SemesterPlateSlot,
} from '../../pages/home/semesterHomeContent';
import AtlasPhotoPicker from '../components/AtlasPhotoPicker';
import { createEmptyCanvasDoc } from '../domain/defaults';
import { invalidatePublicDocCache } from '../public/publicDocCache';
import { editor2Api, type Editor2WorkspaceData } from '../services/editor2Api';
import { workspacePath } from '../services/pageIndex';
import '../../styles/home.css';
import '../styles/semester-template-editor.css';

export default function SemesterHomeTemplateEditor() {
  const [content, setContent] = useState(readSemesterHomeContent);
  const [saveError, setSaveError] = useState<SemesterPlateSlot | null>(null);
  const [workspace, setWorkspace] = useState<Editor2WorkspaceData>();
  const [loadingAttempt, setLoadingAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    void editor2Api.getWorkspace(semesterTemplatePageKey).then(result => {
      if (!active) return;
      if (result.draft?.doc.semesterTemplateContent && !hasPendingSemesterSelection(result.draft.updatedAt)) {
        setContent(normalizeSemesterHomeContent(result.draft.doc.semesterTemplateContent));
      }
      setWorkspace(result);
    }).catch(() => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [loadingAttempt]);

  async function publish() {
    if (!workspace || publishing) return;
    setPublishing(true);
    setMessage('');
    try {
      const slots = ['heroPlate', ...semesterGallerySlots] as const;
      const plates = Object.fromEntries(slots.flatMap(slot =>
        (['Image', 'Title', 'Label'] as const).map(suffix => {
          const key = `${slot}${suffix}` as const;
          return [key, content[key]];
        })));
      const doc = {
        ...(workspace.draft?.doc ?? createEmptyCanvasDoc(semesterTemplatePageKey)),
        semesterTemplateContent: plates,
      };
      const draft = await editor2Api.saveDraft(
        semesterTemplatePageKey, doc, workspace.publication?.versionId ?? null, workspace.draft?.updatedAt ?? null,
      );
      setWorkspace({ ...workspace, draft });
      const publication = await editor2Api.publishDraft(semesterTemplatePageKey, 'Gracias por este semestre', draft.updatedAt);
      setWorkspace({ ...workspace, draft, publication });
      invalidatePublicDocCache(semesterTemplatePageKey);
      setMessage('Láminas publicadas.');
    } catch {
      setMessage('No se pudo publicar. Recarga la vista si otro editor hizo cambios y vuelve a intentarlo.');
    } finally {
      setPublishing(false);
    }
  }

  function selectPlate(slot: SemesterPlateSlot, url: string, label: string, title: string) {
    if (!workspace || publishing) return;
    const next = {
      ...content,
      [`${slot}Image`]: url,
      [`${slot}Title`]: title,
      [`${slot}Label`]: label,
    };
    setContent(next);
    setMessage('');
    try {
      saveSemesterHomeContent(next, workspace.draft?.updatedAt ?? null);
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
        {workspace && !publishing && <AtlasPhotoPicker label={label} onSelect={(url, plateLabel, subtopic) => selectPlate(slot, url, plateLabel, subtopic)} />}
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
          {loadError ? (
            <button type="button" className="e2-button e2-button--quiet" onClick={() => {
              setLoadError(false);
              setLoadingAttempt(value => value + 1);
            }}>Reintentar conexión</button>
          ) : (
            <button type="button" className="e2-button" disabled={!workspace || publishing}
              onClick={() => void publish()}>{publishing ? 'Publicando…' : 'Publicar láminas'}</button>
          )}
          {loadError && <p role="alert">No se pudo cargar el borrador compartido.</p>}
          {message && <p role="status">{message}</p>}
        </div>
        <EndOfSemesterHome content={content} renderPlateControl={renderPlateControl} />
      </main>
      <Footer />
    </div>
  );
}
