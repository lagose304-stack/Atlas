import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import Evaluaciones from './Evaluaciones';

vi.mock('../components/Header', () => ({ default: () => null }));
vi.mock('../components/Footer', () => ({ default: () => null }));
vi.mock('../components/PublicInstructorTests', () => ({ default: () => null }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock('../services/contentPublication', () => ({ getRenderableBlocks: async () => [] }));
vi.mock('../services/catalogService', () => ({
  getCachedTemas: async () => [
    { id: 10, nombre: 'Epitelial', parcial: 'primer', sort_order: 1 },
    { id: 11, nombre: 'Conectivo', parcial: 'primer', sort_order: 2 },
    { id: 12, nombre: 'Introducción a la Microscopía', parcial: 'primer', sort_order: 3 },
    { id: 13, nombre: 'Técnicas Histológicas', parcial: 'primer', sort_order: 4 },
    { id: 30, nombre: 'Sistema urinario', parcial: 'tercer', sort_order: 1 },
  ],
}));
vi.mock('../services/siteMaintenance', () => ({
  canBypassMaintenance: () => false, isFeatureDisabled: () => false, isParcialDisabled: () => false,
  isTemaDisabled: () => false, fetchSiteMaintenanceStatus: async () => ({ disabledFeatures: [] }),
}));
vi.mock('../services/supabase', () => ({
  supabase: {
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        order: async () => ({
          data: [
            { id: 'ready', nombre: 'Epitelial', mode: 'bank', bank_config: { general_count: 4 }, parcial_key: 'primer', tema_id: 10 },
            { id: 'general', nombre: 'Conectivo general', mode: 'bank', bank_config: { general_count: 5 }, parcial_key: 'primer', tema_id: 11 },
            { id: 'special', nombre: 'Conectivo especializado', mode: 'bank', bank_config: { general_count: 3 }, parcial_key: 'primer', tema_id: 11 },
            { id: 'techniques', nombre: 'Técnicas Histológicas', mode: 'bank', bank_config: { general_count: 3 }, parcial_key: 'primer', tema_id: 13 },
            { id: 'empty', nombre: 'Sistema urinario', mode: 'bank', bank_config: { general_count: 0 }, parcial_key: 'tercer', tema_id: 30 },
          ],
          error: null,
        }),
      };
      return query;
    },
  },
}));

it('muestra los dos modos por tema aunque el banco de preguntas esté vacío', async () => {
  render(<MemoryRouter><Evaluaciones /></MemoryRouter>);

  const test = await screen.findByRole('link', { name: 'Teórica · Epitelial' });
  expect(test).toHaveAttribute('href', '/evaluaciones/ejecutar/ready');
  const firstTopic = within(test.closest('li')!);
  expect(firstTopic.queryByText(/preguntas aleatorias/)).not.toBeInTheDocument();
  expect(firstTopic.getByRole('link', { name: 'Placas · Epitelial' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Placas · Primer parcial completo' })).toHaveAttribute(
    'href', '/herramientas/identificador?origen=evaluaciones&modo=parcial&parcial=primer',
  );
  expect(screen.queryByRole('heading', { name: 'Introducción a la Microscopía' })).not.toBeInTheDocument();
  const techniquesCard = within(screen.getByRole('heading', { name: 'Técnicas Histológicas' }).closest('li')!);
  expect(techniquesCard.queryByText('Placas')).not.toBeInTheDocument();
  expect(techniquesCard.queryByText('Señalados')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Teórica · Técnicas Histológicas' })).toHaveAttribute('href', '/evaluaciones/ejecutar/techniques');

  const theory = screen.getByRole('button', { name: 'Teórica · Conectivo' });
  expect(theory).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(theory);
  expect(theory).toHaveAttribute('aria-expanded', 'true');
  const generalTest = screen.getByRole('link', { name: 'Iniciar prueba: Conectivo general' });
  expect(generalTest).toHaveAttribute('href', '/evaluaciones/ejecutar/general');
  expect(screen.getByRole('link', { name: 'Iniciar prueba: Conectivo especializado' })).toHaveAttribute('href', '/evaluaciones/ejecutar/special');
  generalTest.focus();
  fireEvent.keyDown(generalTest, { key: 'Escape' });
  expect(theory).toHaveAttribute('aria-expanded', 'false');
  expect(theory).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: /tercer parcial/i }));
  expect(screen.getByRole('link', { name: 'Señalados · Tercer parcial completo' })).toHaveAttribute(
    'href', '/herramientas/identificador?origen=evaluaciones&modo=senalados-parcial&parcial=tercer',
  );
  expect(screen.getByRole('heading', { name: 'Sistema urinario' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Teórica/ })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Placas · Sistema urinario' })).toHaveAttribute(
    'href', '/herramientas/identificador?origen=evaluaciones&modo=tema&parcial=tercer&tema=30',
  );
  expect(screen.getByRole('link', { name: 'Señalados · Sistema urinario' })).toHaveAttribute(
    'href', '/herramientas/identificador?origen=evaluaciones&modo=senalados&parcial=tercer&tema=30',
  );
});
