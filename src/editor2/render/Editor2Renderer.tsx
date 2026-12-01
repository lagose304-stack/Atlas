import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Render, type Data } from '@puckeditor/core';
import { toPuckData } from '../adapters/puck';
import { portraitLayout } from '../adapters/portraitLayout';
import { PageLayoutScreen, ShowCanvasBackground } from '../components/ResponsiveCanvas';
import { editor2PuckConfig } from '../components/Editor2Blocks';
import { pageLayoutScreen, type ScreenSize } from '../domain/responsive';
import type { CanvasDoc } from '../domain/schema';
import '../styles/editor2.css';

export type Editor2RendererProps = {
  doc: CanvasDoc;
  variant?: 'preview' | 'public';
};

/**
 * Renderizador compartido de Editor 2.0. Usa el mismo config que el editor
 * para paridad 1:1, sin selección, arrastre ni inspector.
 * El fondo del lienzo se reserva para edición. La vista previa y la
 * integración pública muestran los bloques sobre la superficie que las aloja.
 */
const Editor2Renderer: React.FC<Editor2RendererProps> = ({ doc, variant = 'preview' }) => {
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{ screen: ScreenSize; width: number; left: number }>(() => ({
    screen: typeof window === 'undefined' ? 'desktop' : pageLayoutScreen(window.innerWidth, window.innerHeight),
    width: 0,
    left: 0,
  }));
  useLayoutEffect(() => {
    const root = surface.current;
    if (!root) return;
    const measure = () => {
      const screen = pageLayoutScreen(window.innerWidth, window.innerHeight);
      const width = screen === 'mobile' ? document.documentElement.clientWidth || window.innerWidth
        : screen === 'tablet' ? root.clientWidth || window.innerWidth
        : 0;
      const left = screen === 'mobile' ? root.getBoundingClientRect().left : 0;
      setView(previous => previous.screen === screen && previous.width === width && previous.left === left
        ? previous : { screen, width, left });
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(root);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const source = useMemo(() => toPuckData(doc), [doc]);
  const { screen, width, left } = view;
  const data = useMemo(() => screen === 'desktop' ? source : portraitLayout(source, screen, width), [source, screen, width]);

  return (
    <div ref={surface} data-e2-composition={screen === 'desktop' ? 'wide' : screen}
      style={screen === 'mobile' && width > 0 ? {
        '--e2-mobile-width': `${width}px`,
        '--e2-mobile-offset': `${-left}px`,
      } as React.CSSProperties : undefined}
      className={`editor2-scope ${variant === 'public' ? 'e2-public-surface' : 'e2-preview'}`} contentEditable={false}>
      <PageLayoutScreen.Provider value={screen}>
        <ShowCanvasBackground.Provider value={false}>
          <Render config={editor2PuckConfig} data={data as unknown as Data} />
        </ShowCanvasBackground.Provider>
      </PageLayoutScreen.Provider>
    </div>
  );
};

export default Editor2Renderer;
