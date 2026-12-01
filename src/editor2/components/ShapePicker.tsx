import { useEffect, useId, useRef } from 'react';
import { SHAPE_TEMPLATES, SHAPE_TEMPLATE_IDS, type ShapeTemplate } from '../domain/shapeTemplates';
import ShapeFace from './ShapeFace';

export default function ShapePicker({ onChoose, onClose }: {
  onChoose: (shape: ShapeTemplate) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    element.querySelector<HTMLButtonElement>('.e2-shape-picker__choice')?.focus();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={title} className="e2-inspector-dialog e2-shape-picker" onClose={onClose}>
      <header>
        <strong id={title}>Elige una silueta</strong>
        <button type="button" className="e2-button e2-button--quiet" onClick={() => dialog.current?.close()}>Cerrar</button>
      </header>
      <div className="e2-shape-picker__choices">
        {SHAPE_TEMPLATE_IDS.map(shape => (
          <button key={shape} type="button" className="e2-text-template e2-shape-picker__choice" onClick={() => {
            dialog.current?.close();
            onChoose(shape);
          }}>
            <span className="e2-text-template__sample"><ShapeFace shape={shape} /></span>
            <span className="e2-text-template__label">{SHAPE_TEMPLATES[shape]}</span>
          </button>
        ))}
      </div>
    </dialog>
  );
}
