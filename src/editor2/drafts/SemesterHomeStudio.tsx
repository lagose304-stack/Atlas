import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Editor2PreviewScreen from '../components/Editor2PreviewScreen';
import { readSemesterDraft, SEMESTER_DRAFT_EDIT_PATH, SEMESTER_DRAFT_KEY } from './semesterHomeStorage';
import '../../styles/utopia.css';
import '../../style.css';
import '../styles/editor2.css';

function SemesterHomeStudio() {
  const [doc, setDoc] = useState(readSemesterDraft);

  useEffect(() => {
    const syncDraft = (event: StorageEvent) => {
      if (event.key === SEMESTER_DRAFT_KEY) setDoc(readSemesterDraft());
    };
    window.addEventListener('storage', syncDraft);
    return () => window.removeEventListener('storage', syncDraft);
  }, []);

  if (!doc) return (
    <main className="editor2-scope e2-public-main">
      <section className="e2-public-empty">
        <h1>Este borrador fue eliminado</h1>
        <a className="e2-button" href="/editor-paginas-v2/p/home">Volver al editor de Inicio</a>
      </section>
    </main>
  );

  return <Editor2PreviewScreen doc={doc} onExit={() => location.assign(SEMESTER_DRAFT_EDIT_PATH)} />;
}

if (import.meta.env.DEV) {
  if (new URLSearchParams(location.search).has('editar')) location.replace(SEMESTER_DRAFT_EDIT_PATH);
  else createRoot(document.getElementById('root')!).render(<SemesterHomeStudio />);
}
