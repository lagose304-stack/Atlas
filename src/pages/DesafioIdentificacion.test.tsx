import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DesafioIdentificacion, { generateDiverseMatchPlates } from './DesafioIdentificacion';

const plates = [
  { id: 1, tema: 10, name: 'Epitelial', parcial: 'primer' },
  { id: 2, tema: 20, name: 'Conectivo', parcial: 'primer' },
  { id: 3, tema: 30, name: 'Muscular', parcial: 'segundo' },
  { id: 4, tema: 40, name: 'Técnicas Histológicas', parcial: 'primer' },
  { id: 5, tema: 50, name: 'Glandular', parcial: 'primer' },
].map(p => ({ id: p.id, photo_url: `https://r2.atlas-tests.invalid/${p.id}.jpg`, subtema_id: p.id, senalados: p.id !== 1 ? ['Núcleo', 'Citoplasma'] : [], senalados_meta: p.id !== 1 ? [{ label: 'Núcleo', x: .3, y: .5 }, { label: 'Citoplasma', x: .6, y: .5 }] : [], subtemas: { id: p.id, nombre: `Subtema ${p.id}`, temas: { id: p.tema, nombre: p.name, parcial: p.parcial, sort_order: p.id * 10 } } }));

vi.mock('../services/supabase', () => ({ supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: plates, error: null }) }) }) } }));
vi.mock('../services/cloudinaryImages', () => ({ getCloudinaryImageUrl: (url: string) => url }));
vi.mock('../hooks/useSmartBackNavigation', () => ({ useSmartBackNavigation: () => vi.fn() }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock('../services/siteMaintenance', () => ({
  canBypassMaintenance: () => false, isFeatureDisabled: () => false, isParcialDisabled: () => false, isTemaDisabled: () => false,
  fetchSiteMaintenanceStatus: async () => ({ disabledFeatures: [] }), subscribeSiteMaintenanceStatus: () => () => {},
}));

const renderChallenge = (url = '/herramientas/identificador') => render(
  <MemoryRouter initialEntries={[url]}><DesafioIdentificacion /></MemoryRouter>,
);

describe('Selección del desafío', () => {
  it.each([1, 7, 29, 30, 45])('usa hasta 30 placas únicas cuando el tema contiene %s', (count) => {
    const pool = Array.from({ length: count }, (_, index) => ({
      id: index + 1, photo_url: `/plate-${index}.jpg`, subtema_id: index % 3,
      subtema_nombre: `Subtema ${index % 3}`, tema_id: 20, tema_nombre: 'Conectivo', parcial: 'primer',
    }));
    const match = generateDiverseMatchPlates(pool);
    expect(match).toHaveLength(Math.min(30, count));
    expect(new Set(match.map(plate => plate.id)).size).toBe(match.length);
    if (count <= 30) expect(match.map(plate => plate.id).sort((a, b) => a - b)).toEqual(pool.map(plate => plate.id));
    expect(match.every(plate => plate.tema_id === 20)).toBe(true);
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: () => 'false', setItem: vi.fn() });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => window.setTimeout(() => callback(0), 16));
    vi.stubGlobal('cancelAnimationFrame', window.clearTimeout);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('quita todos los parciales y exige un tema del parcial elegido', async () => {
    await act(async () => renderChallenge());
    expect(screen.queryByText('Todos los Parciales')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Tema específico/ }));
    expect(screen.getByRole('button', { name: 'Selecciona un tema' })).toBeDisabled();
    fireEvent.click(screen.getByText('Elige un tema'));
    const themeButtons = screen.getByRole('group', { name: 'Temas disponibles' }).querySelectorAll('button');
    expect([...themeButtons].map(button => button.querySelector('.desafio-theme-name')?.childNodes[0].textContent)).toEqual(['Epitelial', 'Conectivo', 'Glandular']);
    fireEvent.click(screen.getByRole('button', { name: /Epitelial/ }));
    expect(screen.getByRole('button', { name: /Comenzar Desafío \(1 placa\)/ })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /Segundo Parcial/ }));
    expect(screen.getByText('Elige un tema')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Elige un tema'));
    expect(screen.queryByRole('button', { name: /Epitelial/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Muscular/ })).toBeInTheDocument();
  });

  it('solo muestra la placa del tema elegido y mantiene el reloj parado si no carga', async () => {
    await act(async () => renderChallenge());
    fireEvent.click(screen.getByRole('button', { name: /^Tema específico/ }));
    fireEvent.click(screen.getByText('Elige un tema'));
    fireEvent.click(screen.getByRole('button', { name: /Conectivo/ }));
    fireEvent.click(screen.getByRole('button', { name: /Comenzar Desafío/ }));
    await act(async () => vi.advanceTimersByTime(1000));
    await act(async () => vi.advanceTimersByTime(6000));
    const image = screen.getByAltText('Placa histológica a identificar');
    expect(image).toHaveAttribute('src', 'https://r2.atlas-tests.invalid/2.jpg');
    act(() => vi.advanceTimersByTime(20000));
    expect(screen.getByText('15.0')).toBeInTheDocument();
    expect(screen.getByText('Tiempo detenido')).toBeInTheDocument();
    fireEvent.error(image);
    act(() => vi.advanceTimersByTime(20000));
    expect(screen.getByText('15.0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar carga' })).toBeInTheDocument();
  });

  it('ofrece temas con señalados y muestra una sola marca con sus alternativas', async () => {
    await act(async () => renderChallenge());
    fireEvent.click(screen.getByRole('button', { name: /Modo señalados/ }));
    fireEvent.click(screen.getByText('Elige un tema'));
    expect(screen.queryByRole('button', { name: /Epitelial/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Conectivo/ }));
    expect(screen.getByRole('button', { name: /Comenzar Desafío \(2 preguntas\)/ })).toBeEnabled();
    expect(screen.queryByText(/Un señalado por placa/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Comenzar Desafío/ }));
    await act(async () => vi.advanceTimersByTime(1000));
    await act(async () => vi.advanceTimersByTime(6000));
    const image = screen.getByAltText('Placa histológica a identificar');
    expect(image).toHaveAttribute('src', 'https://r2.atlas-tests.invalid/2.jpg');
    Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: 800 }, naturalHeight: { value: 500 }, decode: { value: async () => {} } });
    await act(async () => fireEvent.load(image));
    act(() => vi.advanceTimersByTime(32));
    const marker = screen.getByRole('img', { name: 'Señalado a identificar' });
    expect(marker.textContent).toBe('');
    expect(screen.getAllByRole('img', { name: 'Señalado a identificar' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Núcleo/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Citoplasma/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Subtema 2/ })).not.toBeInTheDocument();
    const firstX = marker.querySelector('circle')?.getAttribute('cx');
    fireEvent.click(screen.getByRole('button', { name: firstX === '240' ? /Núcleo/ : /Citoplasma/ }));
    act(() => vi.advanceTimersByTime(850));
    expect(screen.queryByRole('img', { name: 'Señalado a identificar' })).not.toBeInTheDocument();
    const nextImage = screen.getByAltText('Placa histológica a identificar');
    expect(nextImage).toHaveAttribute('src', 'https://r2.atlas-tests.invalid/2.jpg');
    Object.defineProperties(nextImage, { complete: { value: true }, naturalWidth: { value: 800 }, naturalHeight: { value: 500 }, decode: { value: async () => {} } });
    await act(async () => fireEvent.load(nextImage));
    act(() => vi.advanceTimersByTime(32));
    expect(screen.getByRole('img', { name: 'Señalado a identificar' }).querySelector('circle')?.getAttribute('cx')).not.toBe(firstX);
  });

  it.each([
    ['tema', 'segundo', 30, 3, '¿A qué subtema pertenece esta placa?'],
    ['senalados', 'primer', 20, 2, '¿Qué estructura está señalada?'],
  ])('inicia el modo %s del tema enlazado desde Evaluaciones', async (mode, parcial, tema, plateId, question) => {
    await act(async () => renderChallenge(`/herramientas/identificador?origen=evaluaciones&modo=${mode}&parcial=${parcial}&tema=${tema}`));
    expect(screen.getByRole('heading', { name: 'Preparando la prueba' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Modalidad de práctica' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Evaluaciones' })).toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('heading', { name: '¡Prepárate!' })).toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(6000));
    expect(screen.getByRole('heading', { name: question })).toBeInTheDocument();
    expect(screen.getByAltText('Placa histológica a identificar')).toHaveAttribute('src', `https://r2.atlas-tests.invalid/${plateId}.jpg`);
  });

  it('mantiene deshabilitado el inicio si el tema enlazado no tiene señalados elegibles', async () => {
    await act(async () => renderChallenge('/herramientas/identificador?origen=evaluaciones&modo=senalados&parcial=primer&tema=10'));
    expect(screen.getByRole('alert')).toHaveTextContent('Este tema no tiene señalados disponibles para practicar.');
    expect(screen.getByRole('button', { name: 'Volver a Evaluaciones' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Modalidad de práctica' })).not.toBeInTheDocument();
  });

  it.each(['tema', 'senalados'])('bloquea el acceso directo al modo %s para Técnicas Histológicas', async mode => {
    await act(async () => renderChallenge(`/herramientas/identificador?origen=evaluaciones&modo=${mode}&parcial=primer&tema=40`));
    expect(screen.getByRole('alert')).toHaveTextContent('Este modo está deshabilitado para el tema seleccionado.');
    expect(screen.getByRole('button', { name: 'Volver a Evaluaciones' })).toBeInTheDocument();
  });

  it.each([
    ['parcial', 'segundo', '¿A qué subtema pertenece esta placa?', /\/3\.jpg$/],
    ['senalados-parcial', 'primer', '¿Qué estructura está señalada?', /\/(2|5)\.jpg$/],
  ])('inicia %s desde Evaluaciones sin mostrar el menú', async (mode, parcial, question, imagePattern) => {
    await act(async () => renderChallenge(`/herramientas/identificador?origen=evaluaciones&modo=${mode}&parcial=${parcial}`));
    expect(screen.getByRole('heading', { name: 'Preparando la prueba' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Modalidad de práctica' })).not.toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('heading', { name: '¡Prepárate!' })).toBeInTheDocument();
    await act(async () => vi.advanceTimersByTime(6000));
    expect(screen.getByRole('heading', { name: question })).toBeInTheDocument();
    expect(screen.getByAltText('Placa histológica a identificar').getAttribute('src')).toMatch(imagePattern);
  });

  it('ofrece volver a Evaluaciones si el parcial enlazado carece de material', async () => {
    await act(async () => renderChallenge('/herramientas/identificador?origen=evaluaciones&modo=senalados-parcial&parcial=tercer'));
    expect(screen.getByRole('alert')).toHaveTextContent('Este parcial no tiene señalados disponibles para practicar.');
    expect(screen.getByRole('button', { name: 'Volver a Evaluaciones' })).toBeInTheDocument();
  });
});
