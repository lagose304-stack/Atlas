import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import { saveSemesterHomeContent, semesterHomeDefaults, semesterTemplatePageKey } from './home/semesterHomeContent';
import { createDefaultBlockContent } from '../components/blocks/blockRegistry';
import { createEmptyCanvasDoc } from '../editor2/domain/defaults';
import { fromPuckData, toPuckData } from '../editor2/adapters/puck';
import { createSemesterHomeDraft } from '../editor2/drafts/semesterHome';
import { Editor2PreviewDocProvider } from '../editor2/public/previewDoc';
import { invalidatePublicDocCache } from '../editor2/public/publicDocCache';
import type { Editor2PublicDoc } from '../editor2/services/editor2Api';
import type { ContentBlock } from '../types/contentBlocks';

const mocks = vi.hoisted(() => ({ getBlocks: vi.fn(), getPublicDoc: vi.fn() }));
vi.mock('../services/contentPublication', () => ({ getRenderableBlocks: mocks.getBlocks }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../editor2/services/editor2Api', () => ({ editor2Api: { getPublicDoc: mocks.getPublicDoc } }));
vi.mock('../editor2/render/Editor2Renderer', () => ({
  default: () => <p>Publicación del Editor 2.0</p>,
}));
vi.mock('../services/supabase', () => ({ supabase: { from: vi.fn() } }));
vi.mock('../components/Header', () => ({ default: () => null }));
vi.mock('../components/Footer', () => ({ default: () => null }));
vi.mock('../components/ChristmasCountdown', () => ({ default: () => <p>Cuenta regresiva</p> }));

describe('Datos histológicos publicados en el inicio', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    mocks.getBlocks.mockReset();
    mocks.getPublicDoc.mockReset().mockResolvedValue(null);
    invalidatePublicDocCache();
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('usa los datos de la versión publicada y muestra una sola sección', async () => {
    mocks.getBlocks.mockResolvedValue([{ id: 'facts', entity_type: 'home_page', entity_id: 0, block_type: 'weekly_histology_facts', sort_order: 0,
      content: { ...createDefaultBlockContent('weekly_histology_facts'), fact_1_title: 'Dato modificado en el editor' } }]);
    render(<MemoryRouter><Home /></MemoryRouter>);
    await screen.findByText('Dato modificado en el editor');
    expect(screen.getAllByRole('heading', { name: 'Datos histológicos de la semana' })).toHaveLength(1);
    expect(screen.queryByText('Tres formas de ver el hígado')).not.toBeInTheDocument();
  });

  it('respeta la ocultación publicada sin recuperar el bloque fijo anterior', async () => {
    let resolveBlocks!: (blocks: ContentBlock[]) => void;
    mocks.getBlocks.mockReturnValue(new Promise<ContentBlock[]>(resolve => { resolveBlocks = resolve; }));
    render(<MemoryRouter><Home /></MemoryRouter>);
    await waitFor(() => expect(mocks.getPublicDoc).toHaveBeenCalledWith('home'));
    expect(screen.queryByRole('heading', { name: 'Datos histológicos de la semana' })).not.toBeInTheDocument();

    await act(async () => {
      resolveBlocks([{ id: 'facts', entity_type: 'home_page', entity_id: 0, block_type: 'weekly_histology_facts', sort_order: 0,
        content: { ...createDefaultBlockContent('weekly_histology_facts'), facts_visible: 'false' } }]);
    });
    expect(screen.queryByRole('heading', { name: 'Datos histológicos de la semana' })).not.toBeInTheDocument();
  });

  it('espera la publicación 2.0 sin mostrar los datos del editor original mientras carga', async () => {
    let resolvePublication!: (doc: Editor2PublicDoc) => void;
    mocks.getPublicDoc.mockReturnValue(new Promise<Editor2PublicDoc>(resolve => { resolvePublication = resolve; }));
    mocks.getBlocks.mockResolvedValue([{ id: 'facts', entity_type: 'home_page', entity_id: 0, block_type: 'weekly_histology_facts', sort_order: 0,
      content: createDefaultBlockContent('weekly_histology_facts') }]);
    render(<MemoryRouter><Home /></MemoryRouter>);

    await waitFor(() => expect(mocks.getPublicDoc).toHaveBeenCalledWith('home'));
    expect(screen.queryByRole('heading', { name: 'Datos histológicos de la semana' })).not.toBeInTheDocument();

    await act(async () => {
      resolvePublication({
        pageKey: 'home', versionId: 'version-1', versionNumber: 1, publishedAt: '2026-11-19T12:00:00.000Z',
        doc: createEmptyCanvasDoc('home'),
      });
    });
    expect(await screen.findByText('Publicación del Editor 2.0')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Datos histológicos de la semana' })).not.toBeInTheDocument();
    expect(screen.queryByText('Cuenta regresiva')).not.toBeInTheDocument();
  });

  it('previsualiza una portada completa editada en el lienzo sin secciones fijas ni consultas editoriales', async () => {
    const doc = fromPuckData(toPuckData(createSemesterHomeDraft()));
    expect(doc.replacesHomeContent).toBe(true);
    render(
      <Editor2PreviewDocProvider value={{ pageKey: 'home', doc }}>
        <MemoryRouter><Home /></MemoryRouter>
      </Editor2PreviewDocProvider>,
    );
    expect(await screen.findByText('Publicación del Editor 2.0')).toBeInTheDocument();
    expect(screen.queryByText('Cuenta regresiva')).not.toBeInTheDocument();
    expect(mocks.getPublicDoc).not.toHaveBeenCalled();
    expect(mocks.getBlocks).not.toHaveBeenCalled();
  });

  it('omite las secciones fijas cuando se resuelve una portada completa publicada', async () => {
    mocks.getBlocks.mockResolvedValue([]);
    mocks.getPublicDoc.mockResolvedValue({
      pageKey: 'home', versionId: 'complete', versionNumber: 2, publishedAt: '2026-12-02T12:00:00.000Z',
      doc: createSemesterHomeDraft(),
    });
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText('Publicación del Editor 2.0')).toBeInTheDocument();
    expect(screen.queryByText('Cuenta regresiva')).not.toBeInTheDocument();
  });

  it('muestra los demás bloques publicados por el editor original cuando no hay v2', async () => {
    mocks.getBlocks.mockResolvedValue([
      { id: 'p1', entity_type: 'home_page', entity_id: 0, block_type: 'paragraph', sort_order: 0,
        content: { ...createDefaultBlockContent('paragraph'), text: 'Párrafo publicado desde el editor original' } },
    ]);
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText('Párrafo publicado desde el editor original')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gracias por este semestre.' })).toBeInTheDocument();
    expect(screen.queryByText('Cuenta regresiva')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Así puedes comenzar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Continúa tu recorrido' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Una experiencia que seguimos mejorando' })).not.toBeInTheDocument();
  });

  it('permite revisar una versión hecha en código desde la misma página de Inicio', async () => {
    render(<MemoryRouter initialEntries={['/?portada=fin-de-semestre']}><Home /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Gracias por este semestre.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al temario' })).toHaveAttribute('href', '/temario');
    expect(screen.getByRole('link', { name: 'Evaluaciones' })).toHaveAttribute('href', '/evaluaciones');
    expect(screen.getByRole('heading', { name: 'Hecho con tiempo, para quien apenas empieza.' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Ampliar:/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Lámina pendiente de selección' })).toHaveLength(2);
    expect(mocks.getPublicDoc).not.toHaveBeenCalledWith('home');
    expect(mocks.getBlocks).not.toHaveBeenCalled();
  });

  it('muestra la lámina guardada al volver al Inicio local sin parámetro de vista previa', async () => {
    mocks.getBlocks.mockResolvedValue([]);
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    saveSemesterHomeContent({
      ...semesterHomeDefaults,
      heroPlateImage: 'https://fixture.r2.dev/placas/fixture/73.webp',
      heroPlateTitle: 'Lámina guardada en el editor',
      heroPlateLabel: 'Placa #73',
    });
    render(<MemoryRouter initialEntries={['/']}><Home /></MemoryRouter>);
    expect(await screen.findByRole('img', { name: 'Lámina guardada en el editor' })).toBeInTheDocument();
    expect(mocks.getPublicDoc).not.toHaveBeenCalled();
  });

  it('muestra las láminas publicadas en un navegador sin selección local', async () => {
    mocks.getBlocks.mockResolvedValue([]);
    mocks.getPublicDoc.mockImplementation(async pageKey => pageKey === semesterTemplatePageKey ? {
      pageKey,
      versionId: 'published-template',
      versionNumber: 1,
      publishedAt: '2026-12-06T00:00:00.000Z',
      doc: {
        ...createEmptyCanvasDoc(pageKey),
        semesterTemplateContent: {
          firstPlateImage: 'https://fixture.r2.dev/placas/fixture/73.webp',
          firstPlateTitle: 'Lámina publicada',
        },
      },
    } : null);
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByRole('img', { name: 'Lámina publicada' })).toBeInTheDocument();
  });
});
