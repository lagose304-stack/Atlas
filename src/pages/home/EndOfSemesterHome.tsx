import { lazy, Suspense, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCloudinaryImageUrl } from '../../services/cloudinaryImages';
import { isSemesterHomePath, semesterGallerySlots, semesterHomeDefaults, type SemesterHomeContent, type SemesterPlateSlot } from './semesterHomeContent';
import './end-of-semester.css';
import './semester-hero.css';
import './semester-gallery.css';
import './semester-note.css';

const ImageViewerModal = lazy(() => import('../../components/ImageViewerModal'));

type Plate = {
  title: string;
  image: string;
  label: string;
};

function homePlate(content: SemesterHomeContent, slot: SemesterPlateSlot): Plate | null {
  const image = getCloudinaryImageUrl(content[`${slot}Image`], 'view');
  const label = content[`${slot}Label`];
  if (!image) return null;
  return { image, label, title: content[`${slot}Title`] || label || 'Lámina del Atlas' };
}

export default function EndOfSemesterHome({ content = semesterHomeDefaults, renderPlateControl }: {
  content?: SemesterHomeContent;
  renderPlateControl?: (slot: SemesterPlateSlot, number?: string) => ReactNode;
}) {
  const [openPlate, setOpenPlate] = useState<{ image: string; title: string } | null>(null);
  const [galleryPlate, setGalleryPlate] = useState<Plate | null>(null);
  const galleryDialog = useRef<HTMLDialogElement>(null);
  const heroPlateControl = renderPlateControl?.('heroPlate');
  const heroImage = getCloudinaryImageUrl(content.heroPlateImage, 'view');
  const heroTitle = content.heroPlateTitle || content.heroPlateLabel;
  const slideCount = String(semesterGallerySlots.length).padStart(2, '0');

  return (
    <article className="semester-home">
      <section className="semester-hero" id="portada-fin-semestre" aria-labelledby="semester-home-title"
        style={heroImage ? { '--semester-hero-image': `url(${JSON.stringify(heroImage)})` } as CSSProperties : undefined}>
        <svg className="semester-hero__hud semester-hero__hud-left" viewBox="0 0 110 260" aria-hidden="true">
          <g fill="rgba(160,190,255,.35)">
            <rect x="4" y="0" width="40" height="2" /><rect x="50" y="0" width="30" height="2" />
            <rect x="4" y="8" width="26" height="2" /><rect x="36" y="8" width="44" height="2" />
            <rect x="34" y="40" width="40" height="1.5" /><rect x="34" y="46" width="28" height="1.5" />
          </g>
          <g fill="rgba(110,170,255,.35)">
            <rect x="2" y="150" width="3" height="30" /><rect x="8" y="140" width="3" height="40" />
            <rect x="14" y="128" width="3" height="52" /><rect x="20" y="146" width="3" height="34" />
            <rect x="26" y="120" width="3" height="60" /><rect x="32" y="136" width="3" height="44" />
            <rect x="38" y="152" width="3" height="28" /><rect x="44" y="132" width="3" height="48" />
          </g>
          <path d="M0 220h60v20H90" fill="none" stroke="rgba(160,190,255,.3)" />
        </svg>

        <div className="semester-hero__copy">
          <p className="semester-hero__tag">{content.heroTag}</p>
          <h1 id="semester-home-title">{content.heroTitle}{' '}<br /><em>{content.heroEmphasis}</em></h1>
          <p className="semester-hero__lead">
            {content.heroIntro} <strong>{content.heroIntroEmphasis}</strong>
          </p>
          <div className="semester-hero__actions">
            <a className="semester-hero__btn semester-hero__btn-primary" href="#laminas-del-atlas">
              {content.heroCollectionLabel} <ArrowDown size={14} strokeWidth={2.5} aria-hidden="true" />
            </a>
            <Link className="semester-hero__btn semester-hero__btn-ghost" to={isSemesterHomePath(content.heroTopicPath) ? content.heroTopicPath : semesterHomeDefaults.heroTopicPath}>{content.heroTopicLabel}</Link>
          </div>
          <p className="semester-hero__sign">{content.heroSign} <span>{content.heroTeam}</span> 🔬</p>
        </div>

        <figure className="semester-hero__viewer">
          <div className="semester-hero__stage">
            <div className="semester-hero__frame">
              <span className="semester-hero__spark semester-hero__t" aria-hidden="true" />
              <span className="semester-hero__spark semester-hero__b" aria-hidden="true" />
              <span className="semester-hero__spark semester-hero__l" aria-hidden="true" />
              <span className="semester-hero__spark semester-hero__r" aria-hidden="true" />
              <div className="semester-hero__ruler semester-hero__top" aria-hidden="true">
                <span className="semester-hero__ticks" />
                {heroImage && <span className="semester-hero__meta">{content.heroPlateLabel}</span>}
                <span className="semester-hero__ticks" />
              </div>
              <span className="semester-hero__vruler semester-hero__l" aria-hidden="true" />
              <span className="semester-hero__vruler semester-hero__r" aria-hidden="true" />
              {heroImage ? (
                <button
                  type="button"
                  className="semester-hero__specimen"
                  onClick={() => setOpenPlate({ image: heroImage, title: heroTitle })}
                  aria-label={`Abrir en el visor del Atlas: ${heroTitle}`}
                >
                  <img src={heroImage} alt={heroTitle} />
                </button>
              ) : (
                <div className="semester-hero__specimen semester-hero__specimen--empty">
                  {heroPlateControl ? 'Elige la lámina de portada' : 'Lámina de portada pendiente de selección'}
                </div>
              )}
              <div className="semester-hero__ruler semester-hero__bottom" aria-hidden="true">
                <span className="semester-hero__ticks" />
              </div>
            </div>
            <div className="semester-hero__focus" aria-hidden="true">
              <span className="semester-hero__lbl">ENFOQUE</span>
              <span className="semester-hero__rail" />
              <span className="semester-hero__lbl">FINO</span>
            </div>
          </div>
          {(heroImage || heroPlateControl) && (
            <figcaption className="semester-hero__slide">
              <div className="semester-hero__label" aria-live="polite" aria-atomic="true">
                {heroImage && <><strong>{heroTitle}</strong><small>{content.heroPlateLabel}</small></>}
                {heroPlateControl}
              </div>
            </figcaption>
          )}
        </figure>
      </section>

      <section className="semester-gallery" id="laminas-del-atlas" aria-labelledby="semester-home-collection-title">
        <header className="semester-gallery__header">
          <div>
            <span className="semester-gallery__tag">{content.galleryTag}</span>
            <h2 id="semester-home-collection-title">{content.galleryTitle} <em>{content.galleryEmphasis}</em></h2>
          </div>
          <p className="semester-gallery__subtitle">{content.galleryIntro} <strong>{content.galleryIntroEmphasis}</strong></p>
        </header>
        <div className="semester-gallery__grid">
          {semesterGallerySlots.map((slot, index) => {
            const plate = homePlate(content, slot);
            const number = String(index + 1).padStart(2, '0');
            return (
              <figure className="semester-gallery__card" key={slot}>
                <span className="semester-gallery__spark semester-gallery__top" aria-hidden="true" />
                <span className="semester-gallery__spark semester-gallery__bottom" aria-hidden="true" />
                <div className="semester-gallery__frame">
                  <span className="semester-gallery__ticks semester-gallery__top" aria-hidden="true" />
                  <span className="semester-gallery__ticks semester-gallery__bottom" aria-hidden="true" />
                  <span className="semester-gallery__vertical-ticks semester-gallery__left" aria-hidden="true" />
                  <span className="semester-gallery__vertical-ticks semester-gallery__right" aria-hidden="true" />
                  <div className="semester-gallery__photo">
                    {plate && <img src={plate.image} alt={plate.title} loading="lazy" decoding="async" />}
                    <span className="semester-gallery__badge">Lámina {number}</span>
                    {plate && <button
                      type="button"
                      className="semester-gallery__zoom"
                      onClick={() => {
                        setGalleryPlate(plate);
                        galleryDialog.current?.showModal();
                      }}
                      aria-label={`Ampliar: ${plate.title}`}
                    >
                      <span aria-hidden="true">⤢</span> Ampliar
                    </button>}
                  </div>
                </div>
                <figcaption className="semester-gallery__caption">
                  <div className="semester-gallery__details">
                    {plate ? <>{plate.label && <small>{plate.label}</small>}<h3>{plate.title}</h3></> : <h3>Lámina pendiente de selección</h3>}
                    {renderPlateControl?.(slot, number)}
                  </div>
                  <span className="semester-gallery__count" aria-hidden="true">{number} / {slideCount}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </section>

      <dialog
        className="semester-gallery__dialog"
        ref={galleryDialog}
        aria-label={galleryPlate ? `Lámina ampliada: ${galleryPlate.title}` : 'Lámina ampliada'}
        onClose={() => setGalleryPlate(null)}
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <button type="button" onClick={() => galleryDialog.current?.close()} aria-label="Cerrar">✕</button>
        {galleryPlate && (
          <img src={galleryPlate.image} alt={galleryPlate.title} />
        )}
      </dialog>

      <div className="semester-note-wrap">
        <section className="semester-note" id="nota-del-laboratorio" aria-labelledby="semester-home-dedication-title">
          <span className="semester-note__quote" aria-hidden="true">”</span>
          <div>
            <span className="semester-note__tag">{content.noteTag}</span>
            <h2 id="semester-home-dedication-title">{content.noteTitle} <em>{content.noteEmphasis}</em></h2>
            <p className="semester-note__signature">
              <span>{content.noteSign} <strong>{content.noteTeam}</strong></span>
            </p>
          </div>
          <div className="semester-note__text">
            <p className="semester-note__lead">{content.noteLead}</p>
            <p>{content.noteBody1}</p>
            <p>{content.noteBody2}</p>
            <p>{content.noteBody3}</p>
            <Link className="semester-note__link" to={isSemesterHomePath(content.noteLinkPath) ? content.noteLinkPath : semesterHomeDefaults.noteLinkPath}>
              {content.noteLinkLabel} <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <section className="semester-home__signoff" id="despedida-del-semestre" aria-labelledby="semester-home-signoff-title">
        <div className="semester-home__signoff-rule" aria-hidden="true" />
        <h2 id="semester-home-signoff-title">{content.signoffTitle} <em>{content.signoffEmphasis}</em></h2>
        <p>{content.signoffBody}</p>
        <div className="semester-home__actions">
          <Link className="semester-home__primary" to={isSemesterHomePath(content.signoffPrimaryPath) ? content.signoffPrimaryPath : semesterHomeDefaults.signoffPrimaryPath}>{content.signoffPrimaryLabel} <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" /></Link>
          <Link className="semester-home__secondary" to={isSemesterHomePath(content.signoffSecondaryPath) ? content.signoffSecondaryPath : semesterHomeDefaults.signoffSecondaryPath}>{content.signoffSecondaryLabel}</Link>
        </div>
      </section>

      {openPlate && (
        <Suspense fallback={null}>
          <ImageViewerModal
            src={openPlate.image}
            subtemaNombre={openPlate.title}
            hideSidebar
            allowComparison={false}
            persistWhiteboard={false}
            onClose={() => setOpenPlate(null)}
          />
        </Suspense>
      )}
    </article>
  );
}
