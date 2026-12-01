import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { CanvasDoc } from '../domain/schema';
import { PREVIEW_DOCUMENT, PREVIEW_FRAME_QUERY, PREVIEW_READY, type PreviewDocumentMessage } from '../public/previewFrame';

const previewSizes = {
  mobile: { width: 390, height: 844 },
  portrait: { width: 768, height: 1024 },
  landscape: { width: 1024, height: 768 },
} as const;

export default function Editor2PreviewScreen({ doc, onExit }: { doc: CanvasDoc; onExit: () => void }) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const exitButton = useRef<HTMLButtonElement>(null);
  const [frameVersion, setFrameVersion] = useState(0);
  const [device, setDevice] = useState<'' | keyof typeof previewSizes>('');
  const [scale, setScale] = useState(1);
  const size = device ? previewSizes[device] : undefined;

  useLayoutEffect(() => {
    exitButton.current?.focus();
    const receiveReady = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === iframe.current?.contentWindow && event.data === PREVIEW_READY) {
        setFrameVersion((version) => version + 1);
      }
    };
    window.addEventListener('message', receiveReady);
    return () => window.removeEventListener('message', receiveReady);
  }, []);

  useLayoutEffect(() => {
    const element = stage.current;
    if (!size || !element) return;
    const measure = () => setScale(Math.min(1, element.clientWidth / size.width, element.clientHeight / size.height));
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [size]);

  useEffect(() => {
    if (!frameVersion) return;
    const message: PreviewDocumentMessage = { type: PREVIEW_DOCUMENT, doc };
    iframe.current?.contentWindow?.postMessage(message, window.location.origin);
  }, [doc, frameVersion]);

  return (
    <div className="editor2-scope e2-preview-screen">
      <button className="e2-button e2-preview-exit" type="button" onClick={onExit} ref={exitButton}>
        <ArrowLeft size={16} aria-hidden="true" />
        Volver a editar
      </button>
      <label className="e2-preview-device">
        <span aria-hidden="true">Ver en</span>
        <select aria-label="Ver en" value={device} onChange={event => setDevice(event.target.value as typeof device)}>
          <option value="">Pantalla actual</option>
          <option value="mobile">Celular vertical</option>
          <option value="portrait">Tableta vertical</option>
          <option value="landscape">Tableta horizontal</option>
        </select>
      </label>
      <div className="e2-preview-frame-stage" ref={stage}>
        <div className="e2-preview-frame-fit" style={size ? { width: size.width * scale, height: size.height * scale } : undefined}>
          <iframe
            className="e2-preview-iframe"
            ref={iframe}
            src={`/?${PREVIEW_FRAME_QUERY}`}
            title="Vista previa de la página"
            style={size ? { width: size.width, height: size.height, transform: `scale(${scale})` } : undefined}
          />
        </div>
      </div>
    </div>
  );
}
