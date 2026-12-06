import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadCatalog } from '../services/catalogIndex';
import { EDITOR2_RECENTS_KEY, readRecentPageKeys, rememberPage } from '../services/pageIndex';
import { createEmptyCanvasDoc, createPlacedBlock, createNestedCanvasNode, createLeafPlacedBlock, createTextBlock } from '../domain/defaults';
import { editor2Api, type Editor2DraftRecord } from '../services/editor2Api';
import { useEditor2Store } from '../store/editor2Store';
import { SEMESTER_DRAFT_EDIT_PATH, SEMESTER_DRAFT_KEY } from '../drafts/semesterHomeStorage';
import Editor2Home from './Editor2Home';
import Editor2Workspace from './Editor2Workspace';

const catalogState = vi.hoisted(() => ({
  temas: [] as Array<{ id: number; nombre: string; parcial: string; sort_order: number | null }>,
  subtemas: [] as Array<{ id: number; nombre: string; tema_id: number; sort_order: number | null }>,
}));
const goBack = vi.hoisted(() => vi.fn());

vi.mock('../services/catalogIndex', () => ({
  loadCatalog: vi.fn(async () => ({
    temas: catalogState.temas,
    subtemas: catalogState.subtemas,
  })),
}));

vi.mock('../services/editor2Api', () => ({
  editor2Api: {
    getWorkspace: vi.fn(async (pageKey: string) => ({
      pageKey,
      draft: null,
      versions: [],
      publication: null,
    })),
    saveDraft: vi.fn(),
    createVersion: vi.fn(),
    publishDraft: vi.fn(),
    publishVersion: vi.fn(),
    deleteVersion: vi.fn(),
    getPublicDoc: vi.fn(),
  },
}));

vi.mock('../components/Editor2Canvas', () => ({
  default: ({ doc }: { doc: { pageKey: string } }) => (
    <div data-testid="canvas" className="e2-canvas-root">Lienzo de {doc.pageKey}</div>
  ),
}));

vi.mock('../../components/Header', () => ({ default: () => null }));
vi.mock('../../components/Footer', () => ({ default: () => null }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 } }) }));
vi.mock('../../hooks/useSmartBackNavigation', () => ({ useSmartBackNavigation: () => goBack }));

function installMemoryStorage(): void {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, String(value)); },
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
}

const LocationProbe = ({ showNavigation }: { showNavigation: boolean }) => {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <div data-testid="location">{location.pathname}{location.search}</div>
      {showNavigation && <button onClick={() => navigate('/editor-paginas-v2/p/temario')}>Ir a Temario</button>}
    </>
  );
};

const renderEditor2 = (entry: string, showNavigation = false) => render(
  <MemoryRouter initialEntries={[entry]}>
    <Routes>
      <Route path="/editor-paginas-v2" element={<Editor2Home />} />
      <Route path="/editor-paginas-v2/p/:pageKey" element={<Editor2Workspace />} />
    </Routes>
    <LocationProbe showNavigation={showNavigation} />
  </MemoryRouter>,
);

describe('Editor2Home', () => {
  beforeEach(() => {
    installMemoryStorage();
    catalogState.temas = [];
    catalogState.subtemas = [];
  });

  it('carga el índice local y permite buscar', async () => {
    renderEditor2('/editor-paginas-v2');

    expect(await screen.findByRole('heading', { name: 'Editor de páginas 2.0' })).toBeInTheDocument();
    const input = await screen.findByRole('searchbox', { name: 'Buscar páginas' });
    expect(screen.queryAllByRole('option')).toHaveLength(0);

    fireEvent.change(input, { target: { value: 'temario' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('muestra temas y subtemas del catálogo en el índice', async () => {
    catalogState.temas = [{ id: 7, nombre: 'Tejido epitelial', parcial: 'Primer parcial', sort_order: 1 }];
    catalogState.subtemas = [
      { id: 30, nombre: 'Epitelio simple', tema_id: 7, sort_order: 1 },
      { id: 31, nombre: 'Epitelio estratificado', tema_id: 7, sort_order: 2 },
    ];

    renderEditor2('/editor-paginas-v2');

    expect(await screen.findByRole('button', { name: /Tejido epitelial/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tejido epitelial' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Epitelio simple/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Epitelio estratificado/ })).toBeInTheDocument();
  });

  it('avisa si falla la carga del catálogo sin perder las páginas principales', async () => {
    vi.mocked(loadCatalog).mockRejectedValueOnce(new Error('catálogo no disponible'));

    renderEditor2('/editor-paginas-v2');

    expect(await screen.findByText(/No se pudo cargar el catálogo/)).toBeInTheDocument();
    expect(await screen.findByRole('searchbox', { name: 'Buscar páginas' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Créditos/ }).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('muestra recientes y permite limpiarlos sin borrar contenido', async () => {
    rememberPage('creditos');
    renderEditor2('/editor-paginas-v2');

    expect(await screen.findByRole('link', { name: /Continuar.*Créditos/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar recientes' }));

    expect(screen.queryByRole('link', { name: /Continuar.*Créditos/ })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(EDITOR2_RECENTS_KEY)).toBeNull();
  });

  it('aplica la búsqueda y la sección recibidas en la URL y enfoca si se pide', async () => {
    renderEditor2('/editor-paginas-v2?q=creditos&seccion=Cr%C3%A9ditos&foco=buscador');

    const input = await screen.findByRole('searchbox', { name: 'Buscar páginas' });
    expect(input).toHaveValue('creditos');
    expect(input).toHaveFocus();
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});

describe('Editor2Workspace', () => {
  beforeEach(() => {
    installMemoryStorage();
    useEditor2Store.getState().reset();
    sessionStorage.clear();
    vi.mocked(editor2Api.saveDraft).mockReset();
    goBack.mockClear();
    catalogState.temas = [];
    catalogState.subtemas = [];
  });

  it('abre el listado de portadas hechas en código al entrar a Inicio', async () => {
    vi.mocked(editor2Api.getWorkspace).mockClear();
    renderEditor2('/editor-paginas-v2/p/home');

    expect(screen.getByRole('heading', { name: 'Versiones de Inicio' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gracias por este semestre' })).toBeInTheDocument();
    const preview = screen.getByRole('link', { name: 'Vista previa de Gracias por este semestre' });
    expect(preview).toHaveAttribute('href', '/?portada=fin-de-semestre');
    expect(preview).not.toHaveAttribute('target');
    expect(screen.getByRole('link', { name: 'Editar Gracias por este semestre' })).toHaveAttribute('href', '/editor-paginas-v2/p/home?editar=fin-de-semestre');
    expect(screen.queryByTestId('canvas')).not.toBeInTheDocument();
    expect(editor2Api.getWorkspace).not.toHaveBeenCalled();
  });

  it('abre las cuatro secciones reales de la plantilla desde Editar', async () => {
    renderEditor2('/editor-paginas-v2/p/home');
    fireEvent.click(screen.getByRole('link', { name: 'Editar Gracias por este semestre' }));
    expect(screen.getByRole('heading', { name: 'Gracias por este semestre.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Láminas del semestre.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hecho con tiempo, para quien apenas empieza.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hasta la próxima práctica.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Despedida' })).toHaveAttribute('href', '#despedida-del-semestre');
    expect(await screen.findByRole('button', { name: 'Elegir lámina 01 del Atlas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Elegir lámina 02 del Atlas' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('publica las láminas guardadas en la clave propia de la plantilla', async () => {
    const pageKey = 'home-fin-de-semestre';
    const updatedAt = '2026-12-06T00:00:00.000Z';
    const versionId = 'ef2cfbeb-2836-4454-90af-43fd4a2efcdc';
    localStorage.setItem('atlas:home-template:fin-de-semestre:v1', JSON.stringify({
      heroPlateImage: 'https://fixture.r2.dev/placas/fixture/73.webp',
      heroPlateTitle: 'Lámina del navegador',
    }));
    vi.mocked(editor2Api.saveDraft).mockImplementationOnce(async (_, doc) => ({
      pageKey, doc, baseVersionId: null, updatedAt, actorId: 1,
    }));
    vi.mocked(editor2Api.publishDraft).mockResolvedValueOnce({
      pageKey, versionId, versionNumber: 1, label: 'Gracias por este semestre', actorId: 1, publishedAt: updatedAt,
    });

    renderEditor2('/editor-paginas-v2/p/home?editar=fin-de-semestre');
    await screen.findByRole('button', { name: 'Cambiar lámina' });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar láminas' }));
    await screen.findByText('Láminas publicadas.');
    expect(editor2Api.saveDraft).toHaveBeenCalledWith(pageKey, expect.objectContaining({
      pageKey,
      semesterTemplateContent: expect.objectContaining({ heroPlateTitle: 'Lámina del navegador' }),
    }), null, null);
    expect(editor2Api.publishDraft).toHaveBeenCalledWith(pageKey, 'Gracias por este semestre', updatedAt);
  });

  it('permite abrir el borrador local desde el historial de Inicio sin guardarlo en Supabase', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
    fireEvent.click(await screen.findByRole('button', { name: 'Historial' }));

    expect(screen.getByText('Borrador local')).toBeInTheDocument();
    expect(screen.getByText('Cierre de semestre')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vista previa' })).toHaveAttribute(
      'href', '/borradores/inicio-fin-de-semestre/',
    );
    const edit = screen.getByRole('link', { name: 'Editar' });
    expect(edit).toHaveAttribute('href', SEMESTER_DRAFT_EDIT_PATH);
    expect(edit).not.toHaveAttribute('target');
    fireEvent.click(edit);
    await screen.findByText('Guardado en este navegador');
    expect(screen.getByTestId('location')).toHaveTextContent(SEMESTER_DRAFT_EDIT_PATH);
    expect(screen.getByTestId('canvas').closest('.e2-workspace-grid')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Historial de versiones' })).not.toBeInTheDocument();

    act(() => {
      const state = useEditor2Store.getState();
      state.applyDoc({ ...state.doc!, root: { ...state.doc!.root, props: { depth: 0, gap: 'sm' } } });
    });
    expect(JSON.parse(localStorage.getItem(SEMESTER_DRAFT_KEY)!).root.props.gap).toBe('sm');

    fireEvent.click(screen.getByRole('link', { name: 'Volver al borrador de Inicio' }));
    await screen.findByRole('button', { name: 'Publicar' });
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/editor-paginas-v2\/p\/home\?lienzo=1$/);
    expect(editor2Api.saveDraft).not.toHaveBeenCalled();
    expect(editor2Api.createVersion).not.toHaveBeenCalled();
  });

  it('solo elimina el borrador local si se confirma y lo mantiene oculto al reabrir el historial', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    try {
      renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
      fireEvent.click(await screen.findByRole('button', { name: 'Historial' }));
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
      expect(screen.getByText('Borrador local')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar historial' }));
      fireEvent.click(screen.getByRole('button', { name: 'Historial' }));
      expect(screen.queryByText('Borrador local')).not.toBeInTheDocument();
      expect(editor2Api.deleteVersion).not.toHaveBeenCalled();
    } finally {
      confirm.mockRestore();
    }
  });

  it('abre una página por clave, muestra el breadcrumb y la recuerda', async () => {
    renderEditor2('/editor-paginas-v2/p/temario');

    expect(await screen.findByRole('heading', { name: 'Temario' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Temario' })).toHaveAttribute('href', '/editor-paginas-v2?seccion=Temario');
    expect(screen.getByTestId('location')).toHaveTextContent('/editor-paginas-v2/p/temario');
    expect(readRecentPageKeys()).toEqual(['temario']);
  });

  it('abre el lienzo editable con su barra de guardado', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');

    expect(await screen.findByTestId('canvas')).toHaveTextContent('Lienzo de home');
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Borrador al día');
  });

  it('regresa directamente cuando no hay cambios pendientes', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
    await screen.findByTestId('canvas');
    fireEvent.click(screen.getByRole('button', { name: 'Regresar' }));
    expect(goBack).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('permite cancelar la salida y solo regresa tras guardar correctamente', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
    await screen.findByTestId('canvas');
    act(() => useEditor2Store.getState().insertBlock(createPlacedBlock(createNestedCanvasNode())));
    const current = useEditor2Store.getState().doc!;
    vi.mocked(editor2Api.saveDraft).mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce({
      pageKey: 'home', doc: current, baseVersionId: null, actorId: 1, updatedAt: '2026-12-01T12:00:01Z',
    });

    const back = screen.getByRole('button', { name: 'Regresar' });
    back.focus();
    fireEvent.click(back);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(back).toHaveFocus();
    expect(goBack).not.toHaveBeenCalled();
    expect(editor2Api.saveDraft).not.toHaveBeenCalled();

    fireEvent.click(back);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y salir' }));
    expect(await screen.findByText(/No se pudieron guardar los cambios/)).toBeInTheDocument();
    expect(goBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y salir' }));
    await waitFor(() => expect(goBack).toHaveBeenCalledOnce());
  });

  it('descarta la copia pendiente de esta página al salir sin guardar', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
    await screen.findByTestId('canvas');
    act(() => useEditor2Store.getState().insertBlock(createPlacedBlock(createNestedCanvasNode())));
    const key = 'atlas:editor2:pending:1:home';
    expect(sessionStorage.getItem(key)).not.toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Ver índice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }));
    expect(screen.getByTestId('location').textContent).toBe('/editor-paginas-v2');
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(editor2Api.saveDraft).not.toHaveBeenCalled();
  });

  it('alterna entre edición y vista previa con el mismo documento', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');

    expect(screen.queryByRole('button', { name: 'Volver a editar' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /Vista previa/ }));
    const exit = screen.getByRole('button', { name: 'Volver a editar' });
    expect(exit).toHaveFocus();
    expect(screen.getAllByRole('button')).toEqual([exit]);
    expect(screen.getByRole('combobox', { name: 'Ver en' })).toHaveValue('');
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();

    const previewFrame = screen.getByTitle<HTMLIFrameElement>('Vista previa de la página');
    const previewWindow = previewFrame.contentWindow!;
    const sendDocument = vi.spyOn(previewWindow, 'postMessage');
    act(() => {
      window.dispatchEvent(new MessageEvent('message', {
        source: previewWindow,
        origin: window.location.origin,
        data: 'atlas:editor2-preview-ready',
      }));
    });
    expect(sendDocument).toHaveBeenCalledWith(
      { type: 'atlas:editor2-preview-document', doc: useEditor2Store.getState().doc },
      window.location.origin,
    );
    fireEvent.click(exit);
    expect(screen.getByTestId('canvas')).toBeInTheDocument();
    expect(previewFrame).not.toBeInTheDocument();
    expect(exit).not.toBeInTheDocument();
  });

  it('recupera el borrador de la pestaña al volver a abrir la página', async () => {
    const first = renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
    await screen.findByTestId('canvas');

    const current = useEditor2Store.getState().doc!;
    act(() => {
      useEditor2Store.getState().applyDoc({
        ...current,
        root: {
          ...current.root,
          slots: {
            children: [
              createPlacedBlock(
                createNestedCanvasNode({children: [createLeafPlacedBlock(createTextBlock({ id: '77777777-7777-4777-8777-777777777777', text: 'Persistente' }))]}),
              ),
            ],
          },
        },
      });
    });
    first.unmount();

    // Vaciar el store fuerza a que el borrador venga del caché por página.
    act(() => {
      useEditor2Store.getState().reset();
    });
    expect(useEditor2Store.getState().doc).toBeNull();

    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');

    expect(await screen.findByTestId('canvas')).toHaveTextContent('Lienzo de home');
    expect(useEditor2Store.getState().doc?.pageKey).toBe('home');
    expect(useEditor2Store.getState().doc?.root.slots.children).toHaveLength(1);
    expect(screen.getByText('Se recuperaron los cambios pendientes de esta pestaña.')).toBeInTheDocument();
  });

  it('ignora la respuesta de Inicio si el guardado termina en Temario', async () => {
    let finishSave!: (record: Editor2DraftRecord) => void;
    vi.mocked(editor2Api.saveDraft).mockReturnValueOnce(new Promise((resolve) => { finishSave = resolve; }));
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1', true);
    await screen.findByTestId('canvas');
    const doc = useEditor2Store.getState().doc!;
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(editor2Api.saveDraft).toHaveBeenCalledWith('home', doc, null, null));

    fireEvent.click(screen.getByRole('button', { name: 'Ir a Temario' }));
    expect(await screen.findByTestId('canvas')).toHaveTextContent('Lienzo de temario');
    await act(async () => {
      finishSave({ pageKey: 'home', doc, actorId: 1, baseVersionId: null, updatedAt: '2026-12-01T12:00:01Z' });
    });

    expect(useEditor2Store.getState().lastSavedAt).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Borrador al día');
  });

  it('conserva la copia local si cambia el borrador remoto y exige resolver el conflicto', async () => {
    const first = renderEditor2('/editor-paginas-v2/p/home?lienzo=1');
    await screen.findByTestId('canvas');
    act(() => {
      useEditor2Store.getState().insertBlock(createPlacedBlock(createNestedCanvasNode()));
    });
    first.unmount();
    const remote = createEmptyCanvasDoc('home');
    const revision = '2026-12-01T12:00:01.123456Z';
    const workspace = {
      pageKey: 'home',
      draft: { pageKey: 'home', doc: remote, actorId: 2, baseVersionId: null, updatedAt: revision },
      versions: [],
      publication: null,
    };
    vi.mocked(editor2Api.getWorkspace).mockResolvedValueOnce(workspace).mockResolvedValueOnce(workspace);
    vi.mocked(editor2Api.saveDraft).mockRejectedValueOnce({ code: 'conflict' });
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');

    expect(await screen.findByRole('alert')).toHaveTextContent('El borrador del servidor cambió');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled();
    expect(editor2Api.saveDraft).not.toHaveBeenCalled();
    expect(useEditor2Store.getState().doc?.root.slots.children).toHaveLength(1);

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar mis cambios' }));
    await waitFor(() => expect(editor2Api.saveDraft).toHaveBeenCalledWith('home', expect.anything(), null, revision));
    expect(await screen.findByRole('alert')).toHaveTextContent('El borrador del servidor cambió');
    expect(useEditor2Store.getState().doc?.root.slots.children).toHaveLength(1);
    confirm.mockRestore();
  });

  it('resuelve el título de un tema y el breadcrumb de un subtema', async () => {
    catalogState.temas = [{ id: 7, nombre: 'Tejido epitelial', parcial: 'Primer parcial', sort_order: 1 }];
    catalogState.subtemas = [{ id: 30, nombre: 'Epitelio simple', tema_id: 7, sort_order: 1 }];

    renderEditor2('/editor-paginas-v2/p/subtema-30');

    expect(await screen.findByRole('heading', { name: 'Epitelio simple' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tejido epitelial' })).toHaveAttribute(
      'href',
      '/editor-paginas-v2/p/tema-7',
    );
    expect(readRecentPageKeys()).toEqual(['subtema-30']);
  });

  it('rechaza una clave de página inválida sin grabar recientes', async () => {
    renderEditor2('/editor-paginas-v2/p/Clave%20Inv%C3%A1lida');

    expect(await screen.findByRole('alert')).toHaveTextContent('Enlace de página no válido');
    expect(readRecentPageKeys()).toEqual([]);
  });

  it('avisa de un parámetro de versión inválido', async () => {
    renderEditor2('/editor-paginas-v2/p/home?version=abc');
    expect(await screen.findByRole('alert')).toHaveTextContent('no es válido');
  });

  it('muestra la revisión solicitada cuando el parámetro es válido', async () => {
    renderEditor2('/editor-paginas-v2/p/home?version=7');
    expect(await screen.findByText('Este enlace solicita la revisión n.º 7.')).toBeInTheDocument();
  });

  it('envía Ctrl+K al buscador del índice', async () => {
    renderEditor2('/editor-paginas-v2/p/home?lienzo=1');

    fireEvent.keyDown(window, { key: 'k', metaKey: true });

    expect(screen.getByTestId('location')).toHaveTextContent('/editor-paginas-v2?foco=buscador');
    await screen.findByRole('searchbox', { name: 'Buscar páginas' });
  });
});
