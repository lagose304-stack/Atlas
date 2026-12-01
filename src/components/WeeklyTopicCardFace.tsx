import { useState } from 'react';
import { Microscope } from 'lucide-react';
import '../styles/weeklyHistology.css';

export const ImageCornerMarks = ({ inline = false }: { inline?: boolean }) => {
  const Tag = inline ? 'span' : 'div';
  return <Tag aria-hidden="true" style={{ position: 'absolute', inset: '8px', pointerEvents: 'none', zIndex: 3 }}>
    <span style={{ position: 'absolute', top: 0, left: 0, width: '13px', height: '13px', borderTop: '2.5px solid rgba(255,255,255,0.85)', borderLeft: '2.5px solid rgba(255,255,255,0.85)', borderRadius: '2px 0 0 0' }} />
    <span style={{ position: 'absolute', top: 0, right: 0, width: '13px', height: '13px', borderTop: '2.5px solid rgba(255,255,255,0.85)', borderRight: '2.5px solid rgba(255,255,255,0.85)', borderRadius: '0 2px 0 0' }} />
    <span style={{ position: 'absolute', bottom: 0, left: 0, width: '13px', height: '13px', borderBottom: '2.5px solid rgba(255,255,255,0.85)', borderLeft: '2.5px solid rgba(255,255,255,0.85)', borderRadius: '0 0 0 2px' }} />
    <span style={{ position: 'absolute', bottom: 0, right: 0, width: '13px', height: '13px', borderBottom: '2.5px solid rgba(255,255,255,0.85)', borderRight: '2.5px solid rgba(255,255,255,0.85)', borderRadius: '0 0 2px 0' }} />
  </Tag>;
};

type WeeklyTopicCardFaceProps = {
  name: string;
  kind?: 'Tema' | 'Subtema';
  displayNumber?: string;
  href?: string;
  thumbnailSrc?: string;
  topicCount?: number;
  accent?: string;
  adaptiveTopicCols?: string;
  adaptiveTopicPadding?: string;
  adaptiveTopicLogoSize?: string;
  weeklyTopicColor?: string;
  weeklyTopicSize?: string;
  weeklyTopicWeight?: string | number;
  fallbackOnError?: boolean;
  preview?: boolean;
};

export function WeeklyTopicCardFace({
  name, kind = 'Tema', displayNumber, href, thumbnailSrc, topicCount = 1,
  accent = '#0ea5e9', adaptiveTopicCols = '62px minmax(0, 1fr) 34px',
  adaptiveTopicPadding = '16px 26px', adaptiveTopicLogoSize = '52.7px',
  weeklyTopicColor, weeklyTopicSize, weeklyTopicWeight, fallbackOnError = false, preview = false,
}: WeeklyTopicCardFaceProps) {
  const Tag = preview ? 'span' : 'a';
  const [failedSrc, setFailedSrc] = useState<string>();
  const showThumbnail = thumbnailSrc && thumbnailSrc !== failedSrc;
  return (
    <Tag
      className="cb-weekly-topic"
      data-topic-number={displayNumber}
      href={href}
      style={{
        ['--weekly-accent' as string]: accent,
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: adaptiveTopicCols,
        alignItems: 'center',
        gap: topicCount === 1 ? '16px' : '12px',
        padding: adaptiveTopicPadding,
        overflow: 'hidden',
        borderRadius: topicCount === 1 ? '16px' : topicCount === 2 ? '14px' : '11px',
        background: 'linear-gradient(115deg, rgba(255, 255, 255, 0.96) 0%, rgba(244, 250, 255, 0.9) 100%)',
        border: '1.3px solid rgba(147, 213, 248, 0.7)',
        boxShadow: '0 2px 10px rgba(12, 69, 104, 0.04), inset 0 1px 0 #ffffff',
        color: weeklyTopicColor || '#071b31',
        fontSize: weeklyTopicSize || (topicCount === 1 ? '1.38rem' : topicCount === 2 ? '1.15rem' : '0.98rem'),
        textDecoration: 'none',
        transition: 'transform .2s ease, box-shadow .2s ease, border-color .2s ease, background .2s ease',
      }}
    >
      <span aria-hidden style={{ position: 'absolute', inset: '4px auto 4px 0', width: '3.5px', borderRadius: '0 999px 999px 0', background: `linear-gradient(180deg, ${accent}, #38bdf8)` }} />
      <span className="cb-weekly-lens" aria-hidden="true">
        <span className="cb-weekly-lens-window">
          {showThumbnail ? (
            <>
              <img
                className="cb-weekly-topic-thumb"
                src={thumbnailSrc}
                alt=""
                onError={fallbackOnError ? () => setFailedSrc(thumbnailSrc) : undefined}
                style={{
                  width: adaptiveTopicLogoSize,
                  height: adaptiveTopicLogoSize,
                  objectFit: 'cover',
                  borderRadius: topicCount === 1 ? '12px' : '11px',
                  border: '1.2px solid #ffffff',
                  boxShadow: `0 2px 6px ${accent}25`,
                }}
              />
              <ImageCornerMarks inline />
            </>
          ) : (
            <span className="cb-weekly-lens-fallback" style={{ display: 'grid', placeItems: 'center', width: adaptiveTopicLogoSize, height: adaptiveTopicLogoSize, borderRadius: topicCount === 1 ? '12px' : '11px', color: accent, background: `${accent}12`, border: `1px solid ${accent}25`, fontSize: topicCount === 1 ? '1.45em' : '1.25em' }}>
              <Microscope size={24} strokeWidth={1.5} />
            </span>
          )}
        </span>
      </span>
      <span className="cb-weekly-topic-copy" style={{ display: 'grid', gap: topicCount === 2 ? '2px' : '4px', minWidth: 0 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', width: 'fit-content', padding: topicCount === 1 ? '4px 10px' : topicCount === 2 ? '2px 7px' : '1px 5px', borderRadius: '4px', background: `${accent}14`, color: accent, fontSize: topicCount === 1 ? '0.92rem' : topicCount === 2 ? '0.78rem' : '.72em', fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase' }}>
          {kind}{displayNumber && ` ${displayNumber}`}
        </span>
        <strong style={{ overflow: 'visible', fontSize: topicCount === 1 ? 'clamp(1.38rem, 1.8vw, 1.68rem)' : topicCount === 2 ? 'clamp(1.1rem, 1.4vw, 1.3rem)' : undefined, fontWeight: Number(weeklyTopicWeight || 800), lineHeight: 1.25 }}>
          {name}
        </strong>
      </span>
      <span className="cb-weekly-topic-arrow" aria-hidden style={{ display: 'grid', placeItems: 'center', width: topicCount === 1 ? '42px' : topicCount === 2 ? '34px' : '28px', height: topicCount === 1 ? '42px' : topicCount === 2 ? '34px' : '28px', borderRadius: '50%', color: accent, background: `${accent}12`, border: `1px solid ${accent}25`, fontSize: topicCount === 1 ? '1.6em' : topicCount === 2 ? '1.35em' : '1.15em', fontWeight: 700 }}>
        ›
      </span>
    </Tag>
  );
}
