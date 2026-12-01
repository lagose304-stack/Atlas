import { createContext, useContext, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import type { PageTheme } from '../domain/styleSchema';
import { pageThemeToCssVars } from '../domain/styleToCss';
import { screenForWidth, type ScreenSize } from '../domain/responsive';

export const ShowCanvasBackground = createContext(true);
export const CanvasScreen = createContext<ScreenSize>('desktop');
export const PageLayoutScreen = createContext<ScreenSize | undefined>(undefined);

export function ResponsiveCanvas({ children, theme, style, ...props }: ComponentPropsWithoutRef<'div'> & { theme?: PageTheme }) {
  const root = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<ScreenSize>('desktop');
  const forcedScreen = useContext(PageLayoutScreen);
  const showBackground = useContext(ShowCanvasBackground);

  useLayoutEffect(() => {
    const element = root.current;
    if (forcedScreen) return;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      if (!width) return;
      const next = screenForWidth(width);
      setScreen(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [forcedScreen]);

  const activeScreen = forcedScreen ?? screen;
  return (
    <div {...props} style={{ ...pageThemeToCssVars(theme, showBackground), ...style }} ref={root} data-e2-screen={activeScreen}>
      <CanvasScreen.Provider value={activeScreen}>{children}</CanvasScreen.Provider>
    </div>
  );
}
