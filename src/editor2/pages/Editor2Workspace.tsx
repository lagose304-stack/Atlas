import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ExternalLink } from 'lucide-react';
import Footer from '../../components/Footer';
import Header from '../../components/Header';
import UnsavedChangesDialog from '../../components/page-editor/UnsavedChangesDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useSmartBackNavigation } from '../../hooks/useSmartBackNavigation';
import Editor2Canvas from '../components/Editor2Canvas';
import Editor2PreviewScreen from '../components/Editor2PreviewScreen';
import SaveBar from '../components/SaveBar';
import TemplateDrawer from '../components/TemplateDrawer';
import ThemeDrawer from '../components/ThemeDrawer';
import VersionDrawer from '../components/VersionDrawer';
import { pageKeySchema } from '../domain/schema';
import {
  downloadSemesterDraft,
  isSemesterDraftAvailable,
  readSemesterDraft,
  saveSemesterDraft,
  SEMESTER_DRAFT_KEY,
  SEMESTER_DRAFT_PARAM,
  SEMESTER_DRAFT_TITLE,
} from '../drafts/semesterHomeStorage';
import PageBreadcrumb from '../navigation/PageBreadcrumb';
import {
  EDITOR2_HOME_PATH,
  focusSearchPath,
  loadPageIndex,
  readVersionParam,
  rememberPage,
  type Editor2PageSummary,
} from '../services/pageIndex';
import { useEditor2Store } from '../store/editor2Store';
import { draftStorageKey, writePendingDraft } from '../store/draftCache';
import HomeCodeVersions from './HomeCodeVersions';
import SemesterHomeTemplateEditor from './SemesterHomeTemplateEditor';
import '../styles/editor2.css';

const homeCanvasPath = '/editor-paginas-v2/p/home?lienzo=1';
const kindLabelFor = (page: Editor2PageSummary | undefined): string => {
  if (page?.kind === 'tema') return 'Tema';
  if (page?.kind === 'subtema') return 'Subtema';
  if (page?.kind === 'fixed') return 'Página base';
  return 'Página';
};

function saveLocalWorkspace() {
  const state = useEditor2Store.getState();
  if (!state.doc) return false;
  try {
    if (!saveSemesterDraft(state.doc)) return false;
    state.markSaved();
    return true;
  } catch {
    state.markSaveError('El navegador no permitió guardar el borrador local.');
    return false;
  }
}

const CanvasWorkspace: React.FC = () => {
  const actorId = useAuth().user?.id;
  const { pageKey } = useParams<{ pageKey: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const handleGoBack = useSmartBackNavigation(EDITOR2_HOME_PATH);
  const [pages, setPages] = useState<Editor2PageSummary[]>([]);
  const [preview, setPreview] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [templateSectionId, setTemplateSectionId] = useState<string>();
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<(() => void) | null>(null);
  const leaving = useRef(false);
  const editorScroll = useRef(0);
  const previewTrigger = useRef<HTMLElement | null>(null);
  const togglePreview = () => {
    if (preview) {
      setPreview(false);
      requestAnimationFrame(() => {
        window.scrollTo({ top: editorScroll.current });
        previewTrigger.current?.focus({ preventScroll: true });
      });
      return;
    }
    editorScroll.current = window.scrollY;
    previewTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreview(true);
    requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  };

  const doc = useEditor2Store((state) => state.doc);
  const dirty = useEditor2Store((state) => state.dirty);
  const saveState = useEditor2Store((state) => state.saveState);
  const draftConnection = useEditor2Store((state) => state.draftConnection);
  const recoveredDraft = useEditor2Store((state) => state.recoveredDraft);
  const recoveryKey = useEditor2Store((state) => state.recoveryKey);
  const openWorkspace = useEditor2Store((state) => state.openWorkspace);
  const saveDraftNow = useEditor2Store((state) => state.saveDraftNow);
  const publishDraftNow = useEditor2Store((state) => state.publishDraftNow);
  const unpublishNow = useEditor2Store((state) => state.unpublishNow);

  const parsedKey = pageKeySchema.safeParse(pageKey);
  const parsedPageKey = parsedKey.success ? parsedKey.data : null;
  const editingLocalDraft = import.meta.env.DEV && parsedPageKey === 'home'
    && searchParams.get('borrador') === SEMESTER_DRAFT_PARAM;
  const versionInfo = readVersionParam(searchParams.get('version'));
  const requestNavigation = useCallback((go: () => void) => {
    if (useEditor2Store.getState().dirty) setPendingNavigation(() => go);
    else go();
  }, []);

  const guardLink: React.MouseEventHandler<HTMLAnchorElement> = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!useEditor2Store.getState().dirty) return;
    event.preventDefault();
    const { pathname, search, hash } = event.currentTarget;
    requestNavigation(() => navigate(pathname + search + hash));
  };

  const leaveWorkspace = () => {
    if (!pendingNavigation) return;
    leaving.current = true;
    setPendingNavigation(null);
    pendingNavigation();
  };

  const saveAndLeave = async () => {
    const state = useEditor2Store.getState();
    if (state.dirty && !(editingLocalDraft ? saveLocalWorkspace() : await state.saveDraftNow())) return false;
    const current = useEditor2Store.getState();
    if (current.workspaceEpoch !== state.workspaceEpoch || current.dirty) return false;
    leaveWorkspace();
    return true;
  };

  const discardAndLeave = () => {
    const current = useEditor2Store.getState();
    if (current.saveState === 'saving') return;
    if (current.recoveryKey) writePendingDraft(current.recoveryKey, null);
    leaveWorkspace();
  };

  useEffect(() => {
    let active = true;
    loadPageIndex()
      .then((result) => { if (active) setPages(result.pages); })
      .catch(() => { if (active) setPages([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (parsedKey.success) rememberPage(parsedKey.data);
  }, [pageKey, parsedKey.success]);

  useEffect(() => {
    setPreview(false);
    setHistoryOpen(false);
    setPendingNavigation(null);
    leaving.current = false;
    if (!parsedPageKey || actorId === undefined) return;
    if (editingLocalDraft) {
      const store = useEditor2Store;
      const localDoc = readSemesterDraft();
      if (localDoc) store.getState().setDoc(localDoc);
      const unsubscribe = store.subscribe((state, previous) => {
        if (state.doc !== previous.doc && state.dirty) saveLocalWorkspace();
      });
      const onStorage = (event: StorageEvent) => {
        if (event.key === SEMESTER_DRAFT_KEY && !isSemesterDraftAvailable()) {
          setPreview(false);
          store.getState().reset();
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        unsubscribe();
        window.removeEventListener('storage', onStorage);
        store.getState().reset();
      };
    }
    void openWorkspace(parsedPageKey, actorId);
    return () => useEditor2Store.getState().reset();
  }, [actorId, editingLocalDraft, openWorkspace, parsedPageKey]);

  useEffect(() => {
    if (editingLocalDraft || !dirty || !parsedPageKey || draftConnection !== 'ready' || pendingNavigation) return;
    const timer = window.setTimeout(() => {
      const current = useEditor2Store.getState();
      if (!leaving.current && current.dirty && current.doc?.pageKey === parsedPageKey) {
        void current.saveDraftNow();
      }
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [dirty, doc, draftConnection, editingLocalDraft, parsedPageKey, pendingNavigation]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (leaving.current || !useEditor2Store.getState().dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!pendingNavigation && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        requestNavigation(() => navigate(focusSearchPath()));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, pendingNavigation, requestNavigation]);

  const page = parsedKey.success ? pages.find((item) => item.pageKey === parsedKey.data) : undefined;
  const parentPage = page?.parentPageKey
    ? pages.find((item) => item.pageKey === page.parentPageKey)
    : undefined;
  const title = page?.title ?? (parsedKey.success ? parsedKey.data : 'Página no encontrada');
  const kindLabel = kindLabelFor(page);

  const activeWorkspace = parsedPageKey !== null
    && actorId !== undefined
    && recoveryKey === draftStorageKey(actorId, parsedPageKey);
  const activeDoc = (editingLocalDraft ? recoveryKey === null && doc?.replacesHomeContent : activeWorkspace)
    && doc?.pageKey === parsedPageKey && draftConnection !== 'loading' ? doc : null;
  const reloadDraft = (resolution?: 'server' | 'local') => {
    if (!parsedPageKey || actorId === undefined) return;
    void openWorkspace(parsedPageKey, actorId, resolution);
  };
  const draftNotice = !activeWorkspace ? null : draftConnection === 'conflict' ? (
    <div className="e2-save-bar__error e2-draft-notice">
      <AlertTriangle size={16} aria-hidden="true" />
      <div>
        <p role="alert">El borrador del servidor cambió. Tus cambios siguen en esta pestaña.</p>
        <div className="e2-save-bar__confirm">
          <button type="button" className="e2-button e2-button--quiet" onClick={() => {
            if (window.confirm('¿Descartar tus cambios de esta pestaña y cargar el borrador del servidor?')) reloadDraft('server');
          }}>Cargar borrador del servidor</button>
          <button type="button" className="e2-button e2-button--quiet" onClick={() => {
            if (window.confirm('¿Reemplazar el borrador del servidor con los cambios de esta pestaña?')) reloadDraft('local');
          }}>Guardar mis cambios</button>
        </div>
      </div>
    </div>
  ) : draftConnection === 'offline' ? (
    <div className="e2-save-bar__error e2-draft-notice">
      <AlertTriangle size={16} aria-hidden="true" />
      <div>
        <p role="alert">No se pudo consultar el borrador del servidor. {activeDoc && 'Puedes seguir editando en esta pestaña.'}</p>
        <button type="button" className="e2-button e2-button--quiet" onClick={() => reloadDraft()}>Reintentar conexión</button>
      </div>
    </div>
  ) : recoveredDraft && dirty && draftConnection === 'ready' ? (
    <p className="e2-version-note" role="status">Se recuperaron los cambios pendientes de esta pestaña.</p>
  ) : null;

  return (
    <>
      {pendingNavigation && (
        <UnsavedChangesDialog
          onCancel={() => setPendingNavigation(null)}
          onSave={saveAndLeave}
          onDiscard={discardAndLeave}
          discardDisabled={saveState === 'saving'}
          saveUnavailable={draftConnection === 'conflict'
            ? 'Cancela y resuelve el conflicto para poder guardar tus cambios.'
            : draftConnection !== 'ready' ? 'Cancela y restablece la conexión para poder guardar tus cambios.' : undefined}
        />
      )}
      {preview && activeDoc && <Editor2PreviewScreen doc={activeDoc} onExit={togglePreview} />}
    <div
      className="editor2-scope"
      style={preview && activeDoc ? { display: 'none' } : undefined}
    >
      <Header />
      <main className="e2-main e2-workspace-main">
        <div className="e2-workspace-page">
          <header className="e2-studio-header">
            <div className="e2-studio-header__left">
              <button type="button" className="e2-button e2-button--quiet e2-studio-header__back"
                onClick={() => requestNavigation(handleGoBack)}>
                <ArrowLeft size={16} aria-hidden="true" />
                Regresar
              </button>
              <div className="e2-studio-header__meta">
                <PageBreadcrumb
                  section={page?.section}
                  parentTitle={parentPage?.title}
                  parentPageKey={parentPage?.pageKey}
                  pageTitle={parsedKey.success ? title : undefined}
                  onNavigate={guardLink}
                />
                {parsedKey.success && (
                  <div className="e2-studio-header__title-row">
                    <h1>{editingLocalDraft ? `${title} · ${SEMESTER_DRAFT_TITLE}` : title}</h1>
                    <span className="e2-eyebrow e2-studio-header__kind">
                      {kindLabel}
                      {page?.parcial ? ` · ${page.parcial}` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="e2-studio-header__actions">
              {editingLocalDraft && (
                <Link className="e2-button e2-button--quiet" to={homeCanvasPath} onClick={guardLink}>
                  Volver al borrador de Inicio
                </Link>
              )}
              {editingLocalDraft && activeDoc && (
                <button type="button" className="e2-button e2-button--quiet" onClick={() => downloadSemesterDraft(activeDoc)}>
                  Descargar borrador
                </button>
              )}
              <Link className="e2-button e2-button--quiet" to={EDITOR2_HOME_PATH} onClick={guardLink}>
                Ver índice
              </Link>
              {parsedKey.success && page && (
                <a
                  className="e2-button e2-button--quiet"
                  href={page.publicPath}
                  target="_blank" rel="noopener noreferrer"
                >
                  Ver pública
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          </header>

          {!parsedKey.success ? (
            <section className="e2-alert e2-alert--error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <h1>Enlace de página no válido</h1>
                <p>La clave de la página solo admite minúsculas, números y guiones.</p>
                <Link className="e2-button" to={EDITOR2_HOME_PATH}>Volver al índice</Link>
              </div>
            </section>
          ) : (
            <>
              {versionInfo.invalid && (
                <div className="e2-alert e2-alert--error" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <p>El parámetro <code>version</code> no es válido y se ignoró.</p>
                </div>
              )}
              {versionInfo.version !== null && (
                <div className="e2-version-note" role="status">
                  Este enlace solicita la revisión n.º {versionInfo.version}.
                </div>
              )}

              <div className="e2-workspace-grid">
                <section className="e2-canvas-shell e2-workspace-shell" aria-label="Lienzo de la página">
                  {activeDoc ? (
                    <>
                      <SaveBar
                        preview={preview}
                        localDraft={editingLocalDraft}
                        onTogglePreview={togglePreview}
                        onSave={() => { if (editingLocalDraft) saveLocalWorkspace(); else void saveDraftNow(); }}
                        onPublish={editingLocalDraft ? undefined : () => void publishDraftNow()}
                        onUnpublish={editingLocalDraft ? undefined : () => void unpublishNow()}
                        onOpenTemplates={editingLocalDraft ? undefined : () => { setTemplateSectionId(undefined); setTemplatesOpen(true); }}
                        onOpenTheme={() => setThemeOpen(true)}
                        onOpenHistory={() => setHistoryOpen(true)}
                        publicViewPath={parsedPageKey ? `/vista-v2/${encodeURIComponent(parsedPageKey)}` : undefined}
                        publicSitePath={page?.publicPath}
                      />
                      {draftNotice}
                      {!editingLocalDraft && <TemplateDrawer initialSectionId={templateSectionId} open={templatesOpen} onClose={() => setTemplatesOpen(false)} />}
                      <ThemeDrawer open={themeOpen} onClose={() => setThemeOpen(false)} />
                      {parsedPageKey && (
                        <VersionDrawer
                          open={historyOpen}
                          pageKey={parsedPageKey}
                          onClose={() => setHistoryOpen(false)}
                          onEditLocalDraft={guardLink}
                          onDeleteLocalDraft={editingLocalDraft ? () => navigate('/editor-paginas-v2/p/home', { replace: true }) : undefined}
                          editingLocalDraft={editingLocalDraft}
                        />
                      )}
                      <div className="e2-canvas-shell__body">
                        <Editor2Canvas doc={activeDoc} onSaveSection={editingLocalDraft ? undefined : (id) => {
                          setTemplateSectionId(id);
                          setTemplatesOpen(true);
                        }} />
                      </div>
                    </>
                  ) : editingLocalDraft && !isSemesterDraftAvailable() ? (
                    <p className="e2-version-note" role="status">Este borrador fue eliminado.</p>
                  ) : draftNotice ?? (
                    <div className="e2-canvas-loading" role="status">
                      Preparando el lienzo…
                    </div>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
      </div>
    </>
  );
};

export default function Editor2Workspace() {
  const { pageKey } = useParams<{ pageKey: string }>();
  const [params] = useSearchParams();
  const openLocalDraft = import.meta.env.DEV && params.get('borrador') === SEMESTER_DRAFT_PARAM;
  const openCanvas = params.get('lienzo') === '1' || params.has('version') || openLocalDraft;

  if (pageKey === 'home' && params.get('editar') === 'fin-de-semestre') return <SemesterHomeTemplateEditor />;
  return pageKey === 'home' && !openCanvas ? <HomeCodeVersions /> : <CanvasWorkspace />;
}
