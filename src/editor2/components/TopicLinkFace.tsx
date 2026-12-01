import { WeeklyTopicCardFace } from '../../components/WeeklyTopicCardFace';
import type { CSSProperties } from 'react';
import type { TopicLinkBlock } from '../domain/schema';
import { buttonStyleToCss } from '../domain/styleToCss';
import { TOPIC_LINK_TEMPLATES, type TopicLinkTemplateId } from '../domain/topicLinkTemplates';
import WeeklyButtonContent from './WeeklyButtonContent';

export default function TopicLinkFace({ variant, template = 'weekly', name, kind, number, thumbnailSrc, href, preview = false }: {
  variant: TopicLinkBlock['props']['variant'];
  template?: TopicLinkTemplateId;
  name: string;
  kind?: 'tema' | 'subtema';
  number?: string;
  thumbnailSrc?: string;
  href?: string;
  preview?: boolean;
}) {
  const compact = variant === 'compact';
  const kindLabel = kind === 'subtema' ? 'Subtema' : 'Tema';
  if (template === 'weekly' && !compact) {
    return (
      <span className="cb-weekly-topic-scope cb-weekly-lab">
        <WeeklyTopicCardFace name={name} kind={kindLabel}
          displayNumber={number} thumbnailSrc={thumbnailSrc} href={href} preview={preview} fallbackOnError />
      </span>
    );
  }

  const Tag = preview ? 'span' : 'a';
  if (template === 'weekly') {
    return (
      <Tag className="e2-cta-btn e2-cta-btn--weekly" href={href} style={buttonStyleToCss('weekly', '#604587')}>
        <WeeklyButtonContent thumbnailSrc={thumbnailSrc}>
          <span className="e2-weekly-button__label">{name}</span>
        </WeeklyButtonContent>
      </Tag>
    );
  }

  const { ink, paper, edge, radius, lens, border } = TOPIC_LINK_TEMPLATES[template];
  return (
    <Tag className="e2-topic-link-face" href={href} data-size={compact ? 'compact' : 'large'} data-border={border}
      style={{
        '--e2-weekly-button-accent': ink,
        '--e2-topic-paper': paper,
        '--e2-topic-edge': edge,
        '--e2-topic-radius': `${radius}px`,
        '--e2-topic-lens-radius': typeof lens === 'number' ? `${lens}px` : lens,
      } as CSSProperties}>
      <WeeklyButtonContent thumbnailSrc={thumbnailSrc}>
        <span className="e2-topic-link-face__copy">
          {!compact && <span className="e2-topic-link-face__kind">{kindLabel}{number && ` ${number}`}</span>}
          <span className="e2-weekly-button__label">{name}</span>
        </span>
      </WeeklyButtonContent>
    </Tag>
  );
}
