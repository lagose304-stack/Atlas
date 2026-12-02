import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase';
import BackButton from '../components/BackButton';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AtlasLoadingScreen from '../components/AtlasLoadingScreen';
import ContentBlockRenderer from '../components/ContentBlockRenderer';
import Editor2PublicSlot from '../editor2/public/Editor2PublicSlot';
import type { ContentBlock } from '../types/contentBlocks';
import { getRenderableBlocks } from '../services/contentPublication';
import { getCloudinaryImageUrl } from '../services/cloudinaryImages';
import { logTemaView } from '../services/analytics';
import { useSmartBackNavigation } from '../hooks/useSmartBackNavigation';
import { ArrowLeft, ArrowRight, Eye, Microscope, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import MicroscopyTopicExperience from './MicroscopyTopicExperience';

import {
  canBypassMaintenance,
  fetchSiteMaintenanceStatus,
  isFeatureDisabled,
  isTemaDisabled,
} from '../services/siteMaintenance';
import {
  getCachedSubtemas,
  getCachedTemas,
  getQuickSubtemas,
  getQuickTemaById,
  getQuickTemas,
  prefetchSubtemaPlacas,
  prefetchTema,
} from '../services/catalogService';

interface Tema {
  id: number;
  nombre: string;
  logo_url: string;
  parcial: string;
  sort_order?: number | null;
}

interface Subtema {
  id: number;
  nombre: string;
  descripcion: string;
  tema_id: number;
  logo_url?: string;
}

const normalizeParcial = (parcial: string | null | undefined): string => {
  const normalized = (parcial ?? '').toString().trim().toLowerCase();
  if (normalized.startsWith('prim')) return 'primer';
  if (normalized.startsWith('seg')) return 'segundo';
  if (normalized.startsWith('ter')) return 'tercer';
  return normalized;
};

const StandardSubtemas: React.FC = () => {
  const { temaId } = useParams<{ temaId: string }>();
  const currentTemaId = Number(temaId ?? 0);
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const initialTema = getQuickTemaById(currentTemaId);
  const initialSubtemas = getQuickSubtemas(currentTemaId);
  const initialAllTemas = getQuickTemas();
  const hasCompleteInitialData = Boolean(initialTema && initialSubtemas && initialSubtemas.length > 0);

  const [tema, setTema] = useState<Tema | null>((initialTema as unknown as Tema) ?? null);
  const [subtemas, setSubtemas] = useState<Subtema[]>((initialSubtemas as unknown as Subtema[]) ?? []);
  const [_loading, setLoading] = useState<boolean>(!hasCompleteInitialData);
  const [contentBlocks, setContentBlocks] = useState<ContentBlock[]>([]);
  const [temaLogoFailed, setTemaLogoFailed] = useState(false);
  const [temaLogoSrc, setTemaLogoSrc] = useState('');
  const [failedSubtemaLogos, setFailedSubtemaLogos] = useState<Record<number, boolean>>({});
  const [subtemaFallbackUrls, setSubtemaFallbackUrls] = useState<Record<number, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [allTemas, setAllTemas] = useState<Tema[]>((initialAllTemas as unknown as Tema[]) ?? []);

  const [showOverlay, setShowOverlay] = useState(true);
  const [isOverlayExiting, setIsOverlayExiting] = useState(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    if (!isDataLoaded || isOverlayExiting || !showOverlay) return;

    const MIN_DISPLAY_MS = 500;
    const elapsed = Date.now() - startTimeRef.current;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);

    const exitTimer = window.setTimeout(() => {
      setIsOverlayExiting(true);
      const removeTimer = window.setTimeout(() => {
        setShowOverlay(false);
      }, 360);
      return () => window.clearTimeout(removeTimer);
    }, remaining);

    return () => window.clearTimeout(exitTimer);
  }, [isDataLoaded, isOverlayExiting, showOverlay]);

  const fetchData = useCallback(async () => {
    if (!currentTemaId) {
      setTema(null);
      setSubtemas([]);
      setLoadError('No se recibio un tema valido para mostrar.');
      setLoading(false);
      setIsDataLoaded(true);
      return;
    }

    setLoadError(null);
    void logTemaView(currentTemaId);

    try {
      const [temaResult, subtemasResult, allTemasResult, maintenanceResult, blocksResult] = await Promise.allSettled([
        supabase.from('temas').select('*').eq('id', currentTemaId).single(),
        getCachedSubtemas(currentTemaId),
        getCachedTemas(),
        fetchSiteMaintenanceStatus(),
        getRenderableBlocks('subtemas_page', currentTemaId),
      ]);

      let temaData: Tema | null = null;
      if (temaResult.status === 'fulfilled' && temaResult.value.data) {
        temaData = temaResult.value.data as Tema;
        setTema(temaData);
      } else {
        const fallbackTema = getQuickTemaById(currentTemaId);
        if (fallbackTema) {
          temaData = fallbackTema as unknown as Tema;
          setTema(temaData);
        } else if (allTemasResult.status === 'fulfilled' && Array.isArray(allTemasResult.value)) {
          const fromAll = allTemasResult.value.find((t) => Number(t.id) === currentTemaId);
          if (fromAll) {
            temaData = fromAll as unknown as Tema;
            setTema(temaData);
          }
        }
      }

      if (maintenanceResult.status === 'fulfilled') {
        const maintenanceStatus = maintenanceResult.value;
        const canBypass = canBypassMaintenance(user, isAuthenticated);
        const hasBypassAccess = Boolean(canBypass || isAuthenticated);
        if (!hasBypassAccess && temaData) {
          if (maintenanceStatus.enabled) {
            setLoadError('El sitio se encuentra temporalmente fuera de servicio por mantenimiento.');
            setLoading(false);
            return;
          }
          if (isFeatureDisabled('public_catalog', maintenanceStatus.disabledFeatures)) {
            setLoadError('El catálogo de temas y placas se encuentra temporalmente deshabilitado por mantenimiento.');
            setLoading(false);
            return;
          }
          if (isTemaDisabled(temaData.id, temaData.parcial, maintenanceStatus.disabledFeatures)) {
            setLoadError('Este tema se encuentra temporalmente fuera de servicio por mantenimiento o actualización.');
            setLoading(false);
            return;
          }
        }
      }

      if (subtemasResult.status === 'fulfilled' && Array.isArray(subtemasResult.value) && subtemasResult.value.length > 0) {
        setSubtemas(subtemasResult.value as unknown as Subtema[]);
      } else {
        const fallbackSubtemas = getQuickSubtemas(currentTemaId);
        if (fallbackSubtemas && fallbackSubtemas.length > 0) {
          setSubtemas(fallbackSubtemas as unknown as Subtema[]);
        }
      }

      if (allTemasResult.status === 'fulfilled' && Array.isArray(allTemasResult.value) && allTemasResult.value.length > 0) {
        setAllTemas(allTemasResult.value as unknown as Tema[]);
      } else {
        const fallbackAll = getQuickTemas();
        if (fallbackAll && fallbackAll.length > 0) {
          setAllTemas(fallbackAll as unknown as Tema[]);
        }
      }

      if (blocksResult.status === 'fulfilled' && Array.isArray(blocksResult.value)) {
        setContentBlocks(blocksResult.value as ContentBlock[]);
      }

      if (!temaData && !initialTema) {
        setLoadError('No se pudo cargar la información de este tema. Revisa tu conexión a internet.');
      }
    } catch (err) {
      console.error('Error general cargando subtemas:', err);
    } finally {
      setIsDataLoaded(true);
      setLoading(false);
    }
  }, [currentTemaId, user, isAuthenticated, initialTema]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    setTemaLogoFailed(false);
    setTemaLogoSrc(tema?.logo_url ? getCloudinaryImageUrl(tema.logo_url, 'thumb') : '');
  }, [tema?.logo_url]);

  const orderedTemas = useMemo(() => {
    return [...allTemas].sort((a, b) => {
      const aSort = typeof a.sort_order === 'number' ? a.sort_order : Number.POSITIVE_INFINITY;
      const bSort = typeof b.sort_order === 'number' ? b.sort_order : Number.POSITIVE_INFINITY;
      if (aSort !== bSort) return aSort - bSort;

      return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
    });
  }, [allTemas]);

  const currentTemaParcial = useMemo(() => {
    const fromSelectedTema = orderedTemas.find((item) => item.id === currentTemaId)?.parcial;
    return normalizeParcial(tema?.parcial ?? fromSelectedTema ?? '');
  }, [orderedTemas, currentTemaId, tema?.parcial]);

  const temasDelParcial = useMemo(() => {
    return orderedTemas.filter((item) => normalizeParcial(item.parcial) === currentTemaParcial);
  }, [orderedTemas, currentTemaParcial]);

  const currentTemaParcialIndex = useMemo(() => {
    return temasDelParcial.findIndex((item) => item.id === currentTemaId);
  }, [temasDelParcial, currentTemaId]);

  const temaAnterior = currentTemaParcialIndex > 0 ? temasDelParcial[currentTemaParcialIndex - 1] : null;
  const temaSiguiente =
    currentTemaParcialIndex >= 0 && currentTemaParcialIndex < temasDelParcial.length - 1
      ? temasDelParcial[currentTemaParcialIndex + 1]
      : null;

  const navAnterior = useMemo(() => {
    if (temaAnterior) {
      return {
        targetId: temaAnterior.id,
        label: `← Tema anterior: ${temaAnterior.nombre}`,
      };
    }

    return null;
  }, [temaAnterior]);

  const navSiguiente = useMemo(() => {
    if (temaSiguiente) {
      return {
        targetId: temaSiguiente.id,
        label: `Siguiente tema: ${temaSiguiente.nombre} →`,
      };
    }

    return null;
  }, [temaSiguiente]);

  const handleGoBack = useSmartBackNavigation('/');

  return (
    <div className="atlas-study-page atlas-temario-typography" style={styles.container}>
      <Header />

      <main className="atlas-study-main" style={styles.main}>
        <BackButton onClick={handleGoBack} />

        {loadError ? (
          <section style={styles.card}>
            <div style={styles.errorState}>
              <span style={styles.errorIcon}>⚠️</span>
              <p className="atlas-typo-section-title" style={styles.errorTitle}>No se pudo cargar el contenido</p>
              <p className="atlas-typo-body" style={styles.errorText}>{loadError}</p>
              <button
                type="button"
                style={styles.retryButton}
                onClick={() => {
                  void fetchData();
                }}
              >
                Reintentar
              </button>
            </div>
          </section>
        ) : (
          <section className="atlas-study-card" style={styles.card}>
            {/* Encabezado del tema */}
            <div style={styles.temaHeader}>
              {tema?.logo_url && !temaLogoFailed && (
                <div style={styles.temaLogoWrap}>
                  <img
                    src={temaLogoSrc}
                    alt={tema.nombre}
                    style={styles.temaLogo}
                    loading="lazy"
                    decoding="async"
                    onError={() => {
                      if (tema?.logo_url && temaLogoSrc !== tema.logo_url) {
                        setTemaLogoSrc(tema.logo_url);
                        return;
                      }
                      setTemaLogoFailed(true);
                    }}
                  />
                </div>
              )}
              <div style={styles.temaInfo}>
                <span style={styles.parciallBadge}>
                  {tema?.parcial ? `${tema.parcial.charAt(0).toUpperCase() + tema.parcial.slice(1)} parcial` : ''}
                </span>
                <h1 className="atlas-typo-title" style={styles.temaTitle}>{tema?.nombre ?? 'Tema'}</h1>
              </div>
            </div>

            {/* Separador */}
            <div style={styles.divider} />

            {/* Bloques de contenido editorial (v2 si está publicado, fallback automático a v1) */}
            <Editor2PublicSlot
              pageKey={currentTemaId > 0 ? `tema-${currentTemaId}` : null}
              className="public-editor-content public-editor-content-before-system"
              fallback={
                contentBlocks.length > 0 ? (
                  <div className="public-editor-content public-editor-content-before-system">
                    <ContentBlockRenderer blocks={contentBlocks} />
                  </div>
                ) : null
              }
            />

            {/* Grilla de subtemas */}
            {subtemas.length > 0 && (
              <div className="subtemas-section-wrapper">
                <div className="subtemas-centered-header">
                  <h2 className="subtemas-section-title">Subtemas</h2>
                  <div className="subtemas-title-accent-bar" />
                </div>
                <div className="subtemas-grid-page">
                  {subtemas.map((subtema, idx) => (
                    <button
                      type="button"
                      className="subtema-public-card"
                      key={subtema.id}
                      onMouseEnter={() => prefetchSubtemaPlacas(subtema.id)}
                      onTouchStart={() => prefetchSubtemaPlacas(subtema.id)}
                      onClick={() => navigate(`/ver-placas/${subtema.id}`)}
                    >
                      <div className="subtema-accent-bar" />

                      <div className="subtema-card-media">
                        {subtema.logo_url && !failedSubtemaLogos[subtema.id] ? (
                          <div className="subtema-card-img-wrap">
                            <img
                              src={subtemaFallbackUrls[subtema.id] || getCloudinaryImageUrl(subtema.logo_url, 'thumb')}
                              alt={subtema.nombre}
                              className="subtema-card-img"
                              loading="lazy"
                              decoding="async"
                              onError={() => {
                                const fallbackUrl = subtema.logo_url;
                                if (!subtemaFallbackUrls[subtema.id] && fallbackUrl) {
                                  setSubtemaFallbackUrls((prev) => ({ ...prev, [subtema.id]: fallbackUrl }));
                                } else {
                                  setFailedSubtemaLogos((prev) => ({ ...prev, [subtema.id]: true }));
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <div className="subtema-card-fallback-wrap">
                            <div className="subtema-fallback-ambient" />
                            <div className="subtema-fallback-icon-ring">
                              <Microscope size={28} />
                            </div>
                            <span className="subtema-fallback-label">Histología Atlas</span>
                          </div>
                        )}

                        <div className="subtema-media-badges">
                          <span className="subtema-index-badge">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="subtema-hover-cue">
                          <span>Explorar láminas</span>
                          <Eye size={12} />
                        </div>
                      </div>

                      <div className="subtema-public-copy">
                        <h3 className="subtema-card-title">{subtema.nombre}</h3>
                        {subtema.descripcion && (
                          <p className="subtema-card-desc">{subtema.descripcion}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(navAnterior || navSiguiente) && (
              <section aria-label="Navegación entre temas" style={styles.navigationPanel}>
                <div style={styles.navigationButtonGrid}>
                  {navAnterior && (
                    <button
                      type="button"
                      style={{ ...styles.navigationButton, ...styles.navigationButtonPrevious }}
                      onMouseEnter={() => prefetchTema(navAnterior.targetId)}
                      onTouchStart={() => prefetchTema(navAnterior.targetId)}
                      onClick={() => {
                        navigate(`/subtemas/${navAnterior.targetId}`);
                      }}
                    >
                      <span style={styles.navigationIconShell} aria-hidden="true">
                        <ArrowLeft size={19} strokeWidth={2.4} />
                      </span>
                      <span style={styles.navigationCopy}>
                        <span style={styles.navigationEyebrow}>Tema anterior</span>
                        <span style={styles.navigationTitle}>{navAnterior.label.replace('← Tema anterior: ', '')}</span>
                      </span>
                    </button>
                  )}

                  {navSiguiente && (
                    <button
                      type="button"
                      style={{ ...styles.navigationButton, ...styles.navigationButtonNext }}
                      onMouseEnter={() => prefetchTema(navSiguiente.targetId)}
                      onTouchStart={() => prefetchTema(navSiguiente.targetId)}
                      onClick={() => {
                        navigate(`/subtemas/${navSiguiente.targetId}`);
                      }}
                    >
                      <span style={styles.navigationCopy}>
                        <span style={styles.navigationEyebrow}>Siguiente tema</span>
                        <span style={styles.navigationTitle}>{navSiguiente.label.replace('Siguiente tema: ', '').replace(' →', '')}</span>
                      </span>
                      <span style={styles.navigationIconShell} aria-hidden="true">
                        <ArrowRight size={19} strokeWidth={2.4} />
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {user?.rol === 'Administrador' && (
              <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => navigate(`/historial?scope=tema&temaId=${temaId}&temaNombre=${encodeURIComponent(tema?.nombre || '')}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 20px',
                    background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '12px',
                    fontSize: '0.88em',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(2, 132, 199, 0.25)',
                  }}
                  title="Ver historial de cambios en el contenido de la página y edición de este tema (sin placas)"
                >
                  <Shield size={16} />
                  <span>Ver Historial y Contenido de este Tema</span>
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <Footer />

      {showOverlay && (
        <AtlasLoadingScreen
          fullScreen
          label="Cargando tema…"
          isExiting={isOverlayExiting}
        />
      )}
    </div>
  );
};

const MICROSCOPY_TOPIC_ID = 62;

const Subtemas: React.FC = () => {
  const { temaId } = useParams<{ temaId: string }>();

  if (Number(temaId) === MICROSCOPY_TOPIC_ID) {
    return <MicroscopyTopicExperience key={temaId} temaId={MICROSCOPY_TOPIC_ID} />;
  }

  return <StandardSubtemas key={temaId} />;
};

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '"Montserrat", "Segoe UI", sans-serif',
    color: '#0f172a',
    background: 'radial-gradient(circle at 8% 10%, rgba(186,230,253,.4), transparent 27%), linear-gradient(180deg, #f8fcff 0%, #eef6fc 55%, #f8fbfe 100%)',
  },
  main: {
    flex: 1,
    width: '100%',
    maxWidth: '1280px',
    margin: '0 auto',
    boxSizing: 'border-box',
    display: 'flex', flexDirection: 'column',
    padding: 'clamp(18px, 3vw, 34px) var(--atlas-main-inline-padding, 14px) 48px',
    gap: '16px',
  },
  backButton: {
    alignSelf: 'flex-start',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '16px',
    background: '#ffffff',
    border: '1px solid #e5e7eb',
    color: '#4b5563',
    borderRadius: '999px',
    padding: '8px 16px',
    fontSize: '0.9em',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    fontFamily: 'inherit',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
  },
  card: {
    width: '100%',
    background: 'rgba(255,255,255,.74)',
    borderRadius: '26px',
    padding: 'var(--atlas-study-card-padding, clamp(18px, 3vw, 30px))',
    boxShadow: '0 18px 46px rgba(23,65,101,.08)',
    border: '1px solid rgba(195,216,232,.88)',
    boxSizing: 'border-box',
  },
  temaHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 'clamp(12px, 3vw, 28px)',
    flexWrap: 'wrap',
    padding: 'clamp(8px, 2vw, 16px)',
  },
  temaLogoWrap: {
    flexShrink: 0,
    width: 'clamp(70px, 12vw, 120px)',
    height: 'clamp(70px, 12vw, 120px)',
    borderRadius: '20px',
    overflow: 'hidden',
    boxShadow: '0 12px 28px rgba(15,61,98,.16)',
    border: '3px solid rgba(255,255,255,.9)',
    background: '#f8fafc',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  temaLogo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center center',
  },
  temaInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  parciallBadge: {
    display: 'inline-block',
    padding: '5px 14px',
    borderRadius: '50px',
    background: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)',
    color: '#075985',
    fontSize: '0.82em',
    fontWeight: 700,
    border: '1px solid #7dd3fc',
    letterSpacing: '0.4px',
    width: 'fit-content',
  },
  temaTitle: {
    margin: 0,
    color: '#123b66',
    fontSize: 'clamp(1.7rem, 4vw, 2.8rem)',
  },
  divider: {
    width: '100%',
    height: '1px',
    background: 'linear-gradient(90deg, transparent, #cbd5e1, transparent)',
    margin: 'clamp(16px, 3vw, 28px) 0',
  },
  subtemasHeading: {
    marginBottom: 'clamp(12px, 3vw, 24px)',
    marginTop: 0,
    color: '#123b66',
  },
  subtemasGrid: {
    display: 'grid',
    width: '100%',
    gap: 'clamp(8px, 2vw, 18px)',
    gridTemplateColumns: 'repeat(auto-fill, minmax(clamp(150px, 22vw, 220px), 1fr))',
    boxSizing: 'border-box',
  },
  subtemaCard: {
    borderRadius: '16px',
    padding: 0,
    background: '#fff',
    boxShadow: '0 8px 22px rgba(23,65,101,.08)',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease',
    border: '1px solid rgba(186,230,253,0.8)',
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
  },
  subtemaCardHover: {
    transform: 'translateY(-4px)',
    boxShadow: '0 18px 36px rgba(23,65,101,.16)',
    border: '1px solid rgba(35,134,187,.55)',
  },
  subtemaAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '3px',
    background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
    borderRadius: '14px 14px 0 0',
  },
  subtemaLogoWrap: {
    borderRadius: 0,
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    background: '#f8fafc',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
  },
  subtemaLogo: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center center',
  },
  subtemaIconFallback: {
    borderRadius: 0,
    background: 'linear-gradient(135deg, #e0f2fe, #bae6fd)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
    border: '1px solid #7dd3fc',
  },
  subtemaCopy: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: '5px', padding: '12px 14px', flex: 1 },
  subtemaEyebrow: { display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#2386bb', fontSize: '.68rem', fontWeight: 900, letterSpacing: '.08em', textTransform: 'uppercase' },
  subtemaTitle: {
    lineHeight: 1.3,
    margin: 0,
    wordBreak: 'break-word',
    overflowWrap: 'break-word',
    width: '100%',
    color: '#123b66',
  },
  subtemaDesc: {
    lineHeight: 1.5,
    margin: 0,
    color: '#64748b',
    fontSize: '.82rem',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  subtemaAction: { display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '6px', color: '#176a9d', fontSize: '.76rem', fontWeight: 900 },
  loadingWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '16px',
    padding: '60px 0',
  },
  spinner: {
    width: '44px',
    height: '44px',
    borderRadius: '50%',
    border: '4px solid #e0f2fe',
    borderTop: '4px solid #38bdf8',
    animation: 'spin 0.8s linear infinite',
  },
  loadingText: {
    fontStyle: 'italic',
  },
  errorState: {
    width: '100%',
    padding: 'clamp(22px, 4vw, 42px)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    borderRadius: '12px',
    border: '1px solid #fdba74',
    background: 'linear-gradient(135deg, #fff7ed, #ffedd5)',
    textAlign: 'center',
  },
  errorIcon: {
    fontSize: '1.8em',
    lineHeight: 1,
  },
  errorTitle: {
    margin: 0,
    color: '#9a3412',
  },
  errorText: {
    margin: 0,
    color: '#7c2d12',
    maxWidth: '680px',
  },
  retryButton: {
    border: '1px solid #fdba74',
    background: '#fff',
    color: '#9a3412',
    borderRadius: '8px',
    padding: '8px 14px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  navigationPanel: {
    marginTop: 'clamp(18px, 4vw, 34px)',
    padding: '18px',
    border: '1px solid rgba(125, 211, 252, 0.34)',
    borderRadius: '18px',
    background: 'linear-gradient(135deg, rgba(239, 248, 255, 0.94), rgba(255, 255, 255, 0.96))',
    boxShadow: '0 12px 32px rgba(30, 64, 175, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  navigationButtonGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '12px',
    width: '100%',
  },
  navigationButton: {
    minHeight: '62px',
    border: '1px solid #a9d9ed',
    background: 'linear-gradient(135deg, #eaf7fc 0%, #d9f0fa 100%)',
    color: '#0f3b5c',
    borderRadius: '14px',
    padding: '8px 12px',
    fontFamily: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxShadow: '0 6px 15px rgba(23, 106, 157, 0.12)',
  },
  navigationButtonPrevious: {
    justifyContent: 'flex-start',
  },
  navigationButtonNext: {
    justifyContent: 'flex-end',
    textAlign: 'right',
  },
  navigationIconShell: {
    width: '38px',
    height: '38px',
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '12px',
    color: '#ffffff',
    background: 'linear-gradient(135deg, #176a9d, #2386bb)',
    boxShadow: '0 6px 13px rgba(23, 106, 157, 0.25)',
  },
  navigationCopy: {
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
  },
  navigationEyebrow: {
    color: '#2386bb',
    fontSize: '0.67rem',
    fontWeight: 900,
    letterSpacing: '0.09em',
    textTransform: 'uppercase',
  },
  navigationTitle: {
    color: '#0f3b5c',
    fontSize: '0.9rem',
    fontWeight: 800,
    lineHeight: 1.25,
  },
};

export default Subtemas;




