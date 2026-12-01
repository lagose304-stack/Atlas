import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, ChevronDown, ChevronRight, Microscope, Shield } from 'lucide-react';
import placasThumbnail from '../assets/imagenes/evaluaciones/miniatura_placas.png';
import senaladosThumbnail from '../assets/imagenes/evaluaciones/miniatura_senalados.png';
import teoricaThumbnail from '../assets/imagenes/evaluaciones/miniatura_teorica.png';
import Footer from '../components/Footer';
import Header from '../components/Header';
import PublicInstructorTests from '../components/PublicInstructorTests';
import { useAuth } from '../contexts/AuthContext';
import { usePreservedParam } from '../hooks/usePreservedParam';
import { getCachedTemas, type CatalogTema } from '../services/catalogService';
import { getCloudinaryImageUrl } from '../services/cloudinaryImages';
import { getRenderableBlocks } from '../services/contentPublication';
import { hasHtmlMarkup, toSafeHtml } from '../services/richText';
import {
  canBypassMaintenance,
  fetchSiteMaintenanceStatus,
  isFeatureDisabled,
  isParcialDisabled,
  isTemaDisabled,
  type SiteMaintenanceStatus,
} from '../services/siteMaintenance';
import { supabase } from '../services/supabase';
import type { PublicBankConfig } from '../types/publicQuestionBank';
import { isTopicPracticeDisabled } from '../utils/identificationPractice';
import { determineActiveWeeklyParcial } from './evaluacionesUtils';
import '../styles/instructorTests.css';
import '../styles/publicBankTests.css';

type ParcialKey = 'primer' | 'segundo' | 'tercer';

interface PruebaPublica {
  id: string;
  nombre: string;
  instrucciones: string;
  scope: 'parcial' | 'tema' | 'subtema';
  parcial_key: ParcialKey;
  created_at: string;
  image_url?: string | null;
  mode?: 'legacy' | 'bank' | null;
  bank_config?: PublicBankConfig | null;
  tema_id?: number | null;
  subtema_id?: number | null;
  tema?: { id: number; nombre: string; logo_url?: string | null; sort_order?: number | null } | null;
  subtema?: { id: number; nombre: string; logo_url?: string | null } | null;
}

const PARCIALES: Array<{ key: ParcialKey; label: string; title: string; num: string }> = [
  { key: 'primer', label: 'PRIMER PARCIAL', title: 'Primer parcial', num: '1' },
  { key: 'segundo', label: 'SEGUNDO PARCIAL', title: 'Segundo parcial', num: '2' },
  { key: 'tercer', label: 'TERCER PARCIAL', title: 'Tercer parcial', num: '3' },
];

const toPlainText = (value: string): string => (value || '').replace(/<[^>]+>/g, '').trim();

const InlineRichText: React.FC<{ value: string; fallback?: string }> = ({ value, fallback = '' }) => {
  const content = (value || '').trim();
  if (!content) return <span>{fallback}</span>;
  if (hasHtmlMarkup(content)) {
    return <span dangerouslySetInnerHTML={{ __html: toSafeHtml(content) }} />;
  }
  return <span>{content}</span>;
};

const getConfiguredQuestionTotal = (config: PublicBankConfig | null | undefined): number => {
  if (!config) return 0;
  const general = Math.max(0, Math.floor(Number(config.general_count) || 0));
  const subtemas = Object.values(config.subtema_counts ?? {}).reduce(
    (sum, val) => sum + Math.max(0, Math.floor(Number(val) || 0)),
    0,
  );
  return general + subtemas;
};

const PublicTestAction: React.FC<{
  prueba: PruebaPublica;
  showStart: boolean;
  isAdmin: boolean;
}> = ({ prueba, showStart, isAdmin }) => {
  const plainName = toPlainText(prueba.nombre) || 'Prueba';

  return (
    <li className="pb-eval-theory-item">
      <div className="pb-public-eval-actions">
        {isAdmin && (
          <Link
            to={`/historial?scope=prueba&pruebaId=${encodeURIComponent(String(prueba.id))}&pruebaNombre=${encodeURIComponent(plainName)}`}
            className="instructor-btn pb-mini-btn pb-mini-icon"
            title="Ver historial de cambios de esta evaluación"
            aria-label={`Historial de ${plainName}`}
          >
            <Shield size={14} aria-hidden="true" />
          </Link>
        )}
        {showStart && <Link
          to={`/evaluaciones/ejecutar/${prueba.id}`}
          state={{ from: '/evaluaciones' }}
          className="instructor-btn instructor-btn-primary instructor-bank-open-btn pb-start-eval-btn"
          aria-label={`Iniciar prueba: ${plainName}`}
        >
          <InlineRichText value={prueba.nombre} fallback="Iniciar prueba" />
          <ArrowRight size={15} aria-hidden="true" />
        </Link>}
      </div>
    </li>
  );
};

type EvaluationMode = 'placas' | 'senalados' | 'teorica';

const evaluationModeImages: Record<EvaluationMode, string> = {
  placas: placasThumbnail,
  senalados: senaladosThumbnail,
  teorica: teoricaThumbnail,
};

const EvaluationModeFace: React.FC<{
  mode: EvaluationMode;
  expands?: boolean;
}> = ({ mode, expands }) => {
  const labels: Record<EvaluationMode, string> = { placas: 'Placas', senalados: 'Señalados', teorica: 'Teórica' };
  const Indicator = expands ? ChevronDown : ChevronRight;
  return (
    <>
      <span className="pb-eval-mode-art" aria-hidden="true">
        <img src={evaluationModeImages[mode]} alt="" loading="lazy" decoding="async" />
      </span>
      <span className="pb-eval-mode-label">
        {labels[mode]}
        <Indicator className="pb-eval-mode-indicator" size={12} aria-hidden="true" />
      </span>
    </>
  );
};

const EvaluationTopicCard: React.FC<{
  tema?: CatalogTema;
  pruebas: PruebaPublica[];
  parcial: ParcialKey;
}> = ({ tema, pruebas, parcial }) => {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'Administrador';
  const prueba = pruebas[0];
  const name = tema?.nombre || prueba?.nombre || 'Prueba';
  const plainName = toPlainText(name);
  const practiceTopic = tema && !isTopicPracticeDisabled(plainName) ? tema : undefined;
  const candidateImages = [
    tema?.logo_url,
    prueba?.image_url,
    prueba?.subtema?.logo_url,
    prueba?.tema?.logo_url,
  ].filter((url): url is string => Boolean(url?.trim()));

  const [failedImages, setFailedImages] = React.useState<string[]>([]);
  const [theoryExpanded, setTheoryExpanded] = React.useState(false);
  const theoryButtonRef = React.useRef<HTMLButtonElement>(null);
  const theoryListId = React.useId();
  const currentUrl = candidateImages.find(url => !failedImages.includes(url));
  const thumbSrc = currentUrl ? getCloudinaryImageUrl(currentUrl, 'thumb') : '';

  return (
    <li className="pb-public-eval-card">
      <div className="instructor-bank-topic-head">
        {thumbSrc && <img className="pb-eval-topic-backdrop" src={thumbSrc} alt="" loading="lazy" decoding="async" />}
        <div className="instructor-bank-topic-thumb" aria-hidden="true">
          {currentUrl && thumbSrc ? (
            <img
              src={thumbSrc}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setFailedImages(prev => [...prev, currentUrl])}
            />
          ) : (
            <Microscope size={28} />
          )}
        </div>
        <div className="instructor-bank-topic-info">
          {tema && <span className="instructor-bank-topic-order">Tema</span>}
          <h3><InlineRichText value={name} /></h3>
        </div>
      </div>

      {(practiceTopic || pruebas.length > 0) && <div
        className="pb-eval-card-actions"
        onKeyDown={event => {
          if (event.key !== 'Escape' || !theoryExpanded) return;
          event.stopPropagation();
          setTheoryExpanded(false);
          theoryButtonRef.current?.focus();
        }}
      >
        <div className="pb-eval-modes">
          {practiceTopic && (
            ([{ scope: 'tema', mode: 'placas', label: 'Placas' }, { scope: 'senalados', mode: 'senalados', label: 'Señalados' }] as const).map(({ scope, mode, label }) => (
              <Link
                key={mode}
                to={`/herramientas/identificador?origen=evaluaciones&modo=${scope}&parcial=${parcial}&tema=${practiceTopic.id}`}
                className="pb-eval-mode"
                data-mode={mode}
                aria-label={`${label} · ${plainName}`}
              >
                <EvaluationModeFace mode={mode} />
              </Link>
            ))
          )}
          {pruebas.length === 1 && (
            <Link
              to={`/evaluaciones/ejecutar/${prueba.id}`}
              state={{ from: '/evaluaciones' }}
              className="pb-eval-mode"
              data-mode="teorica"
              aria-label={`Teórica · ${toPlainText(prueba.nombre) || plainName}`}
            >
              <EvaluationModeFace mode="teorica" />
            </Link>
          )}
          {pruebas.length > 1 && (
            <button
              ref={theoryButtonRef}
              type="button"
              className="pb-eval-mode"
              data-mode="teorica"
              aria-label={`Teórica · ${plainName}`}
              aria-controls={theoryListId}
              aria-expanded={theoryExpanded}
              onClick={() => setTheoryExpanded(open => !open)}
            >
              <EvaluationModeFace mode="teorica" expands />
            </button>
          )}
        </div>
        {(pruebas.length > 1 || (pruebas.length === 1 && isAdmin)) && (
          <ul
            className="pb-eval-theory-list"
            id={theoryListId}
            aria-label={pruebas.length > 1 ? `Pruebas teóricas de ${plainName}` : undefined}
            hidden={pruebas.length > 1 && !theoryExpanded}
          >
            {pruebas.map(item => (
              <PublicTestAction
                key={item.id}
                prueba={item}
                showStart={pruebas.length > 1}
                isAdmin={isAdmin}
              />
            ))}
          </ul>
        )}
      </div>}
    </li>
  );
};

const Evaluaciones: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [pruebas, setPruebas] = React.useState<PruebaPublica[]>([]);
  const [maintenanceStatus, setMaintenanceStatus] = React.useState<SiteMaintenanceStatus | null>(null);
  const [allTemasMap, setAllTemasMap] = React.useState<Map<number, CatalogTema>>(new Map());
  const [catalogLoading, setCatalogLoading] = React.useState(true);
  const [catalogError, setCatalogError] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [reloadTick, setReloadTick] = React.useState(0);
  const [selectedParcial, setSelectedParcial] = usePreservedParam<ParcialKey>('parcial', 'primer');
  const hasUserManuallySelectedRef = React.useRef(false);
  const initialUrlParcial = React.useRef(
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('parcial') : null,
  ).current;

  React.useEffect(() => {
    let active = true;
    const loadCatalogAndWeekly = async () => {
      setCatalogLoading(true);
      setCatalogError(false);
      const weeklyBlocks = getRenderableBlocks('home_page', 0).catch(() => null);
      let temas: CatalogTema[];
      try {
        temas = await getCachedTemas();
        if (active) setAllTemasMap(new Map(temas.map(tema => [tema.id, tema])));
      } catch (loadError) {
        console.warn('No se pudo cargar el catálogo de temas.', loadError);
        if (active) setCatalogError(true);
        return;
      } finally {
        if (active) setCatalogLoading(false);
      }

      const blocks = await weeklyBlocks;
      if (!active || !blocks) return;
      if (!initialUrlParcial && !hasUserManuallySelectedRef.current) {
        const activeParcial = determineActiveWeeklyParcial(blocks, temas);
        if (activeParcial) setSelectedParcial(activeParcial);
      }
    };

    void loadCatalogAndWeekly();
    return () => { active = false; };
  }, [initialUrlParcial, reloadTick, setSelectedParcial]);

  React.useEffect(() => {
    void fetchSiteMaintenanceStatus().then(setMaintenanceStatus);
  }, []);

  React.useEffect(() => {
    const loadPublicTests = async () => {
      setIsLoading(true);
      setError('');

      try {
        const { data, error: queryError } = await supabase
          .from('pruebas')
          .select('id, nombre, instrucciones, scope, parcial_key, created_at, image_url, mode, bank_config, tema_id, subtema_id, tema:temas(id, nombre, logo_url, sort_order), subtema:subtemas(id, nombre, logo_url)')
          .eq('estado', 'publicada')
          .eq('mode', 'bank')
          .order('created_at', { ascending: false });

        if (queryError) {
          setPruebas([]);
          setError('No se pudieron cargar las evaluaciones publicadas. Revisa tu conexión a internet.');
        } else {
          setPruebas((data ?? []) as unknown as PruebaPublica[]);
        }
      } catch (err) {
        console.error('Error al cargar pruebas públicas:', err);
        setPruebas([]);
        setError('No se pudieron cargar las evaluaciones en este momento.');
      } finally {
        setIsLoading(false);
      }
    };

    void loadPublicTests();
  }, [reloadTick]);

  const canBypass = canBypassMaintenance(user, isAuthenticated);
  const disabledFeatures = maintenanceStatus?.disabledFeatures;
  const evaluationsDisabled = !canBypass && isFeatureDisabled('evaluations', disabledFeatures ?? []);

  const visiblePruebas = React.useMemo(() => {
    const bankOnly = pruebas.filter(
      p => p.mode === 'bank' && getConfiguredQuestionTotal(p.bank_config) > 0,
    );
    if (canBypass) return bankOnly;
    const disabled = maintenanceStatus?.disabledFeatures ?? [];
    if (isFeatureDisabled('evaluations', disabled)) return [];
    return bankOnly.filter(p => {
      if (isParcialDisabled(p.parcial_key, disabled)) return false;
      if (isTemaDisabled(p.tema_id, p.parcial_key, disabled)) return false;
      return true;
    });
  }, [pruebas, canBypass, maintenanceStatus]);

  const pruebasByParcial = React.useMemo(() => {
    const result: Record<ParcialKey, PruebaPublica[]> = { primer: [], segundo: [], tercer: [] };
    PARCIALES.forEach(({ key }) => {
      result[key] = visiblePruebas
        .filter(item => item.parcial_key === key)
        .sort((a, b) => {
          const temaA = a.tema_id != null ? allTemasMap.get(a.tema_id) : undefined;
          const temaB = b.tema_id != null ? allTemasMap.get(b.tema_id) : undefined;
          const sortA = temaA?.sort_order ?? a.tema?.sort_order ?? 9999;
          const sortB = temaB?.sort_order ?? b.tema?.sort_order ?? 9999;
          if (sortA !== sortB) return sortA - sortB;
          const idA = a.tema_id ?? 999999;
          const idB = b.tema_id ?? 999999;
          if (idA !== idB) return idA - idB;
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
    });
    return result;
  }, [visiblePruebas, allTemasMap]);

  const temasByParcial = React.useMemo(() => {
    const result: Record<ParcialKey, CatalogTema[]> = { primer: [], segundo: [], tercer: [] };
    if (evaluationsDisabled) return result;
    const disabled = disabledFeatures ?? [];
    for (const { key } of PARCIALES) {
      if (!canBypass && isParcialDisabled(key, disabled)) continue;
      const temasConPrueba = new Set(pruebasByParcial[key].map(prueba => prueba.tema_id));
      result[key] = [...allTemasMap.values()]
        .filter(tema => tema.parcial === key && (canBypass || !isTemaDisabled(tema.id, key, disabled)))
        .filter(tema => temasConPrueba.has(tema.id) || !isTopicPracticeDisabled(toPlainText(tema.nombre)))
        .sort((a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity) || a.id - b.id);
    }
    return result;
  }, [allTemasMap, canBypass, disabledFeatures, evaluationsDisabled, pruebasByParcial]);

  const activeParcialMeta = PARCIALES.find(p => p.key === selectedParcial) ?? PARCIALES[0];
  const showParcialPractice = !evaluationsDisabled && (canBypass ||
    !isParcialDisabled(activeParcialMeta.key, disabledFeatures ?? []));
  const activeTests = pruebasByParcial[activeParcialMeta.key] ?? [];
  const activeTopics = temasByParcial[activeParcialMeta.key];
  const testsByTopic = new Map(activeTopics.map(tema => [tema.id, [] as PruebaPublica[]]));
  const standaloneTests = activeTests.filter(prueba => {
    const topicTests = prueba.tema_id == null ? undefined : testsByTopic.get(prueba.tema_id);
    if (!topicTests) return true;
    topicTests.push(prueba);
    return false;
  });

  return (
    <div className="atlas-temario-page atlas-temario-typography" style={pageStyles.container}>
      <Header />
      <main className="atlas-temario-main" style={pageStyles.main}>
        <h1
          id="evaluaciones-main-title"
          style={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            padding: 0,
            margin: '-1px',
            overflow: 'hidden',
            clip: 'rect(0, 0, 0, 0)',
            whiteSpace: 'nowrap',
            border: 0,
          }}
        >
          Evaluaciones — Atlas de Histología
        </h1>

        <section className="temario-main-block" style={pageStyles.boardCard} aria-label="Evaluaciones por parcial">
            <div className="temario-unified-board">
              <nav className="temario-partial-nav-integrated" aria-label="Seleccionar parcial">
                {PARCIALES.map(({ key, label, num }) => {
                  const isActive = activeParcialMeta.key === key;
                  const count = temasByParcial[key].length;
                  const isParcialOff = isParcialDisabled(key, maintenanceStatus?.disabledFeatures ?? []);

                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isActive}
                      className={`temario-integrated-tab ${isActive ? 'is-active' : ''}`}
                      style={{ opacity: isParcialOff && !isActive && !canBypass ? 0.7 : 1 }}
                      onClick={() => {
                        hasUserManuallySelectedRef.current = true;
                        setSelectedParcial(key);
                      }}
                    >
                      {isActive && <span className="integrated-tab-indicator" aria-hidden="true" />}
                      <span className="integrated-tab-num">{num}</span>
                      <span className="integrated-tab-copy">
                        <strong className="integrated-tab-name">
                          {label}
                          {isParcialOff && <span className="temario-maint-tag">(Mantenimiento)</span>}
                        </strong>
                        {!catalogLoading && <span className="integrated-tab-count">
                          {count} {count === 1 ? 'tema' : 'temas'}
                        </span>}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <section
                className="temario-main-section temario-section-enter public-bank-scope pb-eval-board-body"
                aria-label={activeParcialMeta.title}
                aria-busy={!evaluationsDisabled && (catalogLoading || isLoading)}
                key={activeParcialMeta.key}
              >
                {!evaluationsDisabled && (catalogError || error) && (
                  <div className="pb-eval-notice">
                    <p role="alert">{catalogError ? 'No se pudo cargar el catálogo de temas.' : error}</p>
                    <button type="button" className="instructor-btn" onClick={() => setReloadTick(t => t + 1)}>
                      Reintentar
                    </button>
                  </div>
                )}
                {activeTopics.length > 0 || standaloneTests.length > 0 ? (
                  <ul className="instructor-bank-topic-list pb-eval-topic-list">
                    {activeTopics.map(tema => (
                      <EvaluationTopicCard
                        key={`tema-${tema.id}`}
                        tema={tema}
                        pruebas={testsByTopic.get(tema.id) ?? []}
                        parcial={activeParcialMeta.key}
                      />
                    ))}
                    {standaloneTests.map(prueba => (
                      <EvaluationTopicCard
                        key={`prueba-${prueba.id}`}
                        pruebas={[prueba]}
                        parcial={activeParcialMeta.key}
                      />
                    ))}
                  </ul>
                ) : (evaluationsDisabled || (!catalogLoading && !isLoading && !catalogError && !error)) && (
                  <div className="instructor-list-empty" style={{ padding: '44px 16px' }}>
                    <span className="instructor-empty-icon"><BookOpenCheck size={26} aria-hidden="true" /></span>
                    <h3>{evaluationsDisabled ? 'Evaluaciones en mantenimiento' : 'No hay evaluaciones por tema disponibles en este parcial'}</h3>
                  </div>
                )}

                {showParcialPractice && (
                  <section className="pb-eval-parcial-practice" aria-labelledby="pb-eval-parcial-practice-title">
                    <h2 id="pb-eval-parcial-practice-title">Parcial completo</h2>
                    <div className="pb-eval-parcial-modes">
                      <Link
                        to={`/herramientas/identificador?origen=evaluaciones&modo=parcial&parcial=${activeParcialMeta.key}`}
                        className="pb-eval-mode"
                        data-mode="placas"
                        aria-label={`Placas · ${activeParcialMeta.title} completo`}
                      >
                        <EvaluationModeFace mode="placas" />
                      </Link>
                      <Link
                        to={`/herramientas/identificador?origen=evaluaciones&modo=senalados-parcial&parcial=${activeParcialMeta.key}`}
                        className="pb-eval-mode"
                        data-mode="senalados"
                        aria-label={`Señalados · ${activeParcialMeta.title} completo`}
                      >
                        <EvaluationModeFace mode="senalados" />
                      </Link>
                    </div>
                  </section>
                )}
              </section>
            </div>

          {!isLoading && !evaluationsDisabled && (
            <div className="pb-eval-instructors-slot">
              <PublicInstructorTests reloadKey={reloadTick} />
            </div>
          )}

          {user?.rol === 'Administrador' && (
            <div className="pb-eval-audit-bar">
              <button
                type="button"
                className="instructor-btn"
                onClick={() => navigate('/historial?entity=prueba')}
                title="Ver historial y auditoría de creación y edición de pruebas"
              >
                <Shield size={16} aria-hidden="true" />
                <span>Ver Historial y Auditoría de Pruebas</span>
              </button>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
};

const pageStyles: { [key: string]: React.CSSProperties } = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    background: 'transparent',
    color: '#0f172a',
    fontFamily: '"Montserrat", "Segoe UI", sans-serif',
    boxSizing: 'border-box',
    width: '100%',
    padding: 'clamp(8px, 2vw, 24px)',
  },
  main: {
    width: '100%',
    maxWidth: '1600px',
    display: 'flex',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    flexDirection: 'column',
    gap: 0,
    padding: 0,
    margin: '0 auto',
    background: '#ffffff',
    borderLeft: '1px solid rgba(186, 225, 249, 0.92)',
    borderRight: '1px solid rgba(186, 225, 249, 0.92)',
    borderTop: 'none',
    borderBottom: 'none',
    boxShadow: '0 16px 42px rgba(8, 33, 75, 0.16)',
    boxSizing: 'border-box',
    flex: 1,
  },
  boardCard: {
    position: 'relative',
    width: '100%',
    maxWidth: '100%',
    background: '#ffffff',
    borderRadius: 0,
    padding: 0,
    boxShadow: 'none',
    border: 'none',
    margin: 0,
    boxSizing: 'border-box',
    flex: 1,
  },
};

export default Evaluaciones;
