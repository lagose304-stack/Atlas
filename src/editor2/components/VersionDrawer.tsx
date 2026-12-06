import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, History, Pencil, Plus, Rocket, Trash2, X } from 'lucide-react';
import { deleteSemesterDraft, isSemesterDraftAvailable, SEMESTER_DRAFT_EDIT_PATH, SEMESTER_DRAFT_KEY, SEMESTER_DRAFT_PATH, SEMESTER_DRAFT_TITLE } from '../drafts/semesterHomeStorage';
import { useEditor2Store } from '../store/editor2Store';

export type VersionDrawerProps = {
  open: boolean;
  pageKey: string;
  onClose: () => void;
  onEditLocalDraft?: React.MouseEventHandler<HTMLAnchorElement>;
  onDeleteLocalDraft?: () => void;
  editingLocalDraft?: boolean;
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('es', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

const VersionDrawer: React.FC<VersionDrawerProps> = ({ open, pageKey, onClose, onEditLocalDraft, onDeleteLocalDraft, editingLocalDraft }) => {
  const versions = useEditor2Store((state) => state.versions);
  const publication = useEditor2Store((state) => state.publication);
  const publishing = useEditor2Store((state) => state.publishing);
  const createVersionNow = useEditor2Store((state) => state.createVersionNow);
  const publishVersionNow = useEditor2Store((state) => state.publishVersionNow);
  const deleteVersionNow = useEditor2Store((state) => state.deleteVersionNow);
  const [label, setLabel] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [localDraftAvailable, setLocalDraftAvailable] = useState(() => import.meta.env.DEV && isSemesterDraftAvailable());
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!import.meta.env.DEV || !open || pageKey !== 'home') return;
    setLocalDraftAvailable(isSemesterDraftAvailable());
    const syncDraft = (event: StorageEvent) => {
      if (event.key === SEMESTER_DRAFT_KEY) setLocalDraftAvailable(isSemesterDraftAvailable());
    };
    window.addEventListener('storage', syncDraft);
    return () => window.removeEventListener('storage', syncDraft);
  }, [open, pageKey]);

  if (!open) return null;

  const publicUrl = `/vista-v2/${encodeURIComponent(pageKey)}`;
  const hasLocalSemesterDraft = import.meta.env.DEV && pageKey === 'home' && localDraftAvailable;

  function handleDeleteLocalDraft() {
    if (!window.confirm('¿Eliminar el borrador local de cierre de semestre y sus cambios guardados?')) return;
    try {
      deleteSemesterDraft();
      setLocalDraftAvailable(false);
      setLocalError('');
      onDeleteLocalDraft?.();
    } catch {
      setLocalError('El navegador no permitió eliminar el borrador local.');
    }
  }

  const handleCreateVersion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating) return;
    setCreating(true);
    const created = await createVersionNow(label.trim());
    setCreating(false);
    if (created) setLabel('');
  };

  return (
    <div className="e2-drawer-backdrop" onClick={onClose}>
      <aside
        className="e2-version-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Historial de versiones"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="e2-version-drawer__head">
          <div className="e2-version-drawer__title">
            <History size={16} aria-hidden="true" />
            <h2>Historial de versiones</h2>
          </div>
          <button
            type="button"
            className="e2-icon-button"
            aria-label="Cerrar historial"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {!editingLocalDraft && <div className="e2-version-drawer__pub">
          {publication ? (
            <>
              <span className="e2-version-pill-live">
                <CheckCircle2 size={13} aria-hidden="true" />
                Publicada · v{publication.versionNumber}
              </span>
              <a
                href={publicUrl}
                target="_blank" rel="noopener noreferrer"
                className="e2-button e2-button--quiet"
              >
                <span>Ver vista v2</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            </>
          ) : (
            <span className="e2-version-drawer__empty-pub">
              Sin versión publicada aún. Guardar borrador nunca afecta la vista pública.
            </span>
          )}
        </div>}

        {!editingLocalDraft && <form className="e2-version-drawer__create" onSubmit={handleCreateVersion}>
          <input
            type="text"
            aria-label="Etiqueta de nueva versión"
            placeholder="Etiqueta opcional (ej. Revisión de epitelios)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={120}
          />
          <button type="submit" className="e2-button" disabled={creating}>
            <Plus size={14} aria-hidden="true" />
            <span>{creating ? 'Creando…' : 'Crear versión'}</span>
          </button>
        </form>}

        <div className="e2-version-drawer__list">
          {localError && <p role="alert" className="e2-version-drawer__empty">{localError}</p>}
          {versions.length === 0 && !hasLocalSemesterDraft ? (
            <p className="e2-version-drawer__empty">
              Todavía no hay versiones guardadas para esta página.
            </p>
          ) : (
            <ul>
              {hasLocalSemesterDraft && (
                <li className="e2-version-item e2-version-item--local">
                  <div className="e2-version-item__meta">
                    <div className="e2-version-item__top"><strong>Borrador local</strong></div>
                    <p className="e2-version-item__label">{SEMESTER_DRAFT_TITLE}</p>
                  </div>
                  <div className="e2-version-item__actions">
                    <a className="e2-button e2-button--quiet" href={SEMESTER_DRAFT_PATH}
                      target="_blank" rel="noopener noreferrer">
                      Vista previa
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                    {!editingLocalDraft && <Link className="e2-button e2-button--quiet" to={SEMESTER_DRAFT_EDIT_PATH}
                      onClick={onEditLocalDraft}>
                      <Pencil size={13} aria-hidden="true" />
                      Editar
                    </Link>}
                    <button type="button" className="e2-button e2-button--quiet e2-button--danger" onClick={handleDeleteLocalDraft}>
                      <Trash2 size={13} aria-hidden="true" />
                      Eliminar
                    </button>
                  </div>
                </li>
              )}
              {versions.map((ver) => {
                const isBusy = busyId === ver.id;
                return (
                  <li key={ver.id} className={`e2-version-item${ver.isPublished ? ' is-published' : ''}`}>
                    <div className="e2-version-item__meta">
                      <div className="e2-version-item__top">
                        <strong>v{ver.versionNumber}</strong>
                        {ver.isPublished && <span className="e2-version-item__badge">Publicada</span>}
                      </div>
                      {ver.label && <p className="e2-version-item__label">{ver.label}</p>}
                      <small>{formatDate(ver.createdAt)}</small>
                    </div>
                    <div className="e2-version-item__actions">
                      {!ver.isPublished && (
                        <>
                          <button
                            type="button"
                            className="e2-button e2-button--quiet"
                            disabled={publishing || isBusy}
                            onClick={async () => {
                              setBusyId(ver.id);
                              await publishVersionNow(ver.id);
                              setBusyId(null);
                            }}
                          >
                            <Rocket size={13} aria-hidden="true" />
                            <span>Publicar</span>
                          </button>
                          <button
                            type="button"
                            className="e2-button e2-button--quiet e2-button--danger"
                            aria-label={`Eliminar versión ${ver.versionNumber}`}
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(ver.id);
                              await deleteVersionNow(ver.id);
                              setBusyId(null);
                            }}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
};

export default VersionDrawer;
