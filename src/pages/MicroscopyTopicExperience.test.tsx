import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyCanvasDoc } from '../editor2/domain/defaults';
import { Editor2PreviewDocProvider } from '../editor2/public/previewDoc';
import { invalidatePublicDocCache } from '../editor2/public/publicDocCache';
import MicroscopyTopicExperience from './MicroscopyTopicExperience';

const mocks = vi.hoisted(() => ({
  getPublicDoc: vi.fn(),
  from: vi.fn(),
  maintenance: vi.fn(),
}));

vi.mock('../editor2/services/editor2Api', () => ({ editor2Api: { getPublicDoc: mocks.getPublicDoc } }));
vi.mock('../editor2/render/Editor2Renderer', () => ({ default: () => <h1>Contenido del Editor 2.0</h1> }));
vi.mock('../services/supabase', () => ({ supabase: { from: mocks.from } }));
vi.mock('../services/analytics', () => ({ logTemaView: vi.fn() }));
vi.mock('../services/siteMaintenance', () => ({
  canBypassMaintenance: () => false,
  fetchSiteMaintenanceStatus: mocks.maintenance,
  isFeatureDisabled: () => false,
  isTemaDisabled: () => false,
}));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock('../components/Header', () => ({ default: () => null }));
vi.mock('../components/Footer', () => ({ default: () => null }));
vi.mock('../components/ImageViewerModal', () => ({ default: () => null }));
vi.mock('../components/InteractiveMapViewerModal', () => ({ default: () => null }));

const pageKey = 'tema-62';
const topic = { id: 62, nombre: 'Introducción a la microscopía', logo_url: null, parcial: 'primer' };
const renderTopic = () => render(<MemoryRouter><MicroscopyTopicExperience temaId={62} /></MemoryRouter>);

describe('Publicación de Introducción a la microscopía', () => {
  beforeEach(() => {
    invalidatePublicDocCache();
    mocks.getPublicDoc.mockReset().mockResolvedValue(null);
    mocks.maintenance.mockReset().mockResolvedValue({ enabled: false, disabledFeatures: [] });
    mocks.from.mockReset().mockImplementation((table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        not: () => query,
        single: async () => ({ data: topic, error: null }),
        order: async () => ({ data: [], error: null }),
      };
      expect(['temas', 'subtemas', 'placas', 'interactive_maps']).toContain(table);
      return query;
    });
  });

  it('muestra la publicación v2 y recupera la experiencia original cuando se retira', async () => {
    mocks.getPublicDoc.mockResolvedValueOnce({
      pageKey, versionNumber: 1, doc: createEmptyCanvasDoc(pageKey),
    });
    const published = renderTopic();
    expect(await screen.findByRole('heading', { name: 'Contenido del Editor 2.0' })).toBeInTheDocument();
    expect(mocks.from.mock.calls).toEqual([['temas']]);
    expect(screen.queryByRole('navigation', { name: 'Secciones del laboratorio' })).not.toBeInTheDocument();

    published.unmount();
    invalidatePublicDocCache(pageKey);
    renderTopic();
    expect(await screen.findByRole('heading', { name: topic.nombre })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Secciones del laboratorio' })).toBeInTheDocument();
    expect(mocks.from).toHaveBeenCalledWith('interactive_maps');
  });

  it('conserva el control de mantenimiento para la publicación', async () => {
    mocks.getPublicDoc.mockResolvedValueOnce({ pageKey, versionNumber: 1, doc: createEmptyCanvasDoc(pageKey) });
    mocks.maintenance.mockResolvedValueOnce({ enabled: true, disabledFeatures: [] });
    renderTopic();
    expect(await screen.findByText(/fuera de servicio por mantenimiento/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Contenido del Editor 2.0' })).not.toBeInTheDocument();
  });

  it('previsualiza el lienzo directamente sin consultar la publicación ni el laboratorio original', async () => {
    render(
      <Editor2PreviewDocProvider value={{ pageKey, doc: createEmptyCanvasDoc(pageKey) }}>
        <MemoryRouter><MicroscopyTopicExperience temaId={62} /></MemoryRouter>
      </Editor2PreviewDocProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Contenido del Editor 2.0' })).toBeInTheDocument();
    expect(mocks.getPublicDoc).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
