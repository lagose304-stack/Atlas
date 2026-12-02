import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import { createDefaultBlockContent } from '../components/blocks/blockRegistry';
import { createEmptyCanvasDoc } from '../editor2/domain/defaults';
import { invalidatePublicDocCache } from '../editor2/public/publicDocCache';
import type { Editor2PublicDoc } from '../editor2/services/editor2Api';
import type { ContentBlock } from '../types/contentBlocks';

const mocks = vi.hoisted(() => ({ getBlocks: vi.fn(), getPublicDoc: vi.fn() }));
vi.mock('../services/contentPublication', () => ({ getRenderableBlocks: mocks.getBlocks }));
vi.mock('../editor2/services/editor2Api', () => ({ editor2Api: { getPublicDoc: mocks.getPublicDoc } }));
vi.mock('../editor2/render/Editor2Renderer', () => ({
  default: () => <p>Publicación del Editor 2.0</p>,
}));
vi.mock('../services/supabase', () => ({ supabase: { from: vi.fn() } }));
vi.mock('../components/Header', () => ({ default: () => null }));
vi.mock('../components/Footer', () => ({ default: () => null }));
vi.mock('../components/ChristmasCountdown', () => ({ default: () => null }));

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
  });

  it('muestra los demás bloques publicados por el editor original cuando no hay v2', async () => {
    mocks.getBlocks.mockResolvedValue([
      { id: 'p1', entity_type: 'home_page', entity_id: 0, block_type: 'paragraph', sort_order: 0,
        content: { ...createDefaultBlockContent('paragraph'), text: 'Párrafo publicado desde el editor original' } },
    ]);
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(await screen.findByText('Párrafo publicado desde el editor original')).toBeInTheDocument();
  });
});
