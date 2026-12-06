import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ContentBlockRenderer from '../components/ContentBlockRenderer';
import Footer from '../components/Footer';
import Header from '../components/Header';
import { useAuth } from '../contexts/AuthContext';
import { Editor2PublicContent, useResolvedEditor2Publication } from '../editor2/public/Editor2PublicSlot';
import { useEditor2PreviewDoc } from '../editor2/public/previewDoc';
import { getRenderableBlocks } from '../services/contentPublication';
import { hasPermission } from '../security/permissions';
import type { ContentBlock } from '../types/contentBlocks';
import { ActiveHomeVersion, getHomeVersion } from './home/versions';
import {
  normalizeSemesterHomeContent, readSemesterHomeContent, semesterGallerySlots, semesterTemplatePageKey,
} from './home/semesterHomeContent';
import '../styles/home.css';

function HomeEditorialBlocks() {
  const [blocks, setBlocks] = useState<ContentBlock[]>([]);

  useEffect(() => {
    let active = true;
    void getRenderableBlocks('home_page', 0).then((publishedBlocks) => {
      if (active) setBlocks(publishedBlocks as ContentBlock[]);
    }).catch((error) => {
      if (active) console.error('Error fetching home content blocks:', error);
    });
    return () => { active = false; };
  }, []);

  const featured = blocks.find(block => block.block_type === 'exam_week') ??
    blocks.find(block => block.block_type === 'weekly_publication');
  const facts = blocks.filter(block => block.block_type === 'weekly_histology_facts');
  const other = blocks.filter(block => block !== featured && block.block_type !== 'weekly_histology_facts');

  if (!blocks.length) return null;

  return (
    <div className="home-editorial-blocks">
      {featured && (
        <section className="home-weekly-publication" aria-label="Publicación destacada">
          <ContentBlockRenderer blocks={[featured]} />
        </section>
      )}
      {facts.length > 0 && <ContentBlockRenderer blocks={facts} />}
      {other.length > 0 && (
        <section className="public-editor-content" aria-label="Contenido editorial">
          <ContentBlockRenderer blocks={other} />
        </section>
      )}
    </div>
  );
}

export default function Home() {
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();
  const canPreview = import.meta.env.DEV || (isAuthenticated && hasPermission(user?.rol, 'editar_paginas'));
  const requestedVersion = canPreview ? getHomeVersion(searchParams.get('portada')) : undefined;
  const previewDoc = useEditor2PreviewDoc('home');
  const localContent = canPreview ? readSemesterHomeContent() : undefined;
  const hasLocalSelection = localContent !== undefined && (
    Boolean(localContent.heroPlateImage) || semesterGallerySlots.some(slot => Boolean(localContent[`${slot}Image`]))
  );
  const showLocalTemplate = import.meta.env.DEV && hasLocalSelection;
  const forceCode = requestedVersion !== undefined || showLocalTemplate;
  const publication = useResolvedEditor2Publication('home', Boolean(forceCode || previewDoc));
  const editorDoc = previewDoc ?? (forceCode ? undefined : publication?.doc);
  const showCode = !editorDoc && (forceCode || publication === null);
  const useLocalContent = showLocalTemplate || (requestedVersion !== undefined && hasLocalSelection);
  const templatePublication = useResolvedEditor2Publication(semesterTemplatePageKey, !showCode || useLocalContent);
  const templateContent = useLocalContent
    ? localContent
    : templatePublication?.doc.semesterTemplateContent
      ? normalizeSemesterHomeContent(templatePublication.doc.semesterTemplateContent)
      : undefined;
  const CodeVersion = requestedVersion?.Component ?? ActiveHomeVersion;

  useEffect(() => {
    if (editorDoc || showCode) window.dispatchEvent(new CustomEvent('atlas:page-ready'));
  }, [editorDoc, showCode]);

  return (
    <div className="atlas-home-page">
      <Header />
      <main className={`atlas-home-main public-editor-main has-editor-content${editorDoc ? '' : ' atlas-home-main--code'}`}>
        {editorDoc ? (
          <Editor2PublicContent
            doc={editorDoc}
            versionNumber={previewDoc ? undefined : publication?.versionNumber}
            className="home-editor2-full"
            ariaLabel="Contenido principal"
          />
        ) : showCode && (
          <>
            <CodeVersion content={templateContent} />
            {!requestedVersion && <HomeEditorialBlocks />}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
