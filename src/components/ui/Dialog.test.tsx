import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

function Harness({ onOuterClose }: { onOuterClose: () => void }) {
  const [count, setCount] = useState(0);
  const [inner, setInner] = useState(false);
  return (
    <Dialog open onClose={() => onOuterClose()} title="Externo">
      <input aria-label="primero" />
      <input aria-label="segundo" onChange={() => setCount(count + 1)} />
      <button type="button" onClick={() => setInner(true)}>
        abrir interno
      </button>
      <Dialog open={inner} onClose={() => setInner(false)} title="Interno">
        <p>contenido interno</p>
      </Dialog>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('no roba el foco cuando el contenido se vuelve a renderizar', () => {
    render(<Harness onOuterClose={vi.fn()} />);
    const second = screen.getByLabelText('segundo');
    second.focus();
    fireEvent.change(second, { target: { value: 'a' } });
    expect(document.activeElement).toBe(second);
  });

  it('Esc cierra solo el diálogo de arriba', () => {
    const onOuterClose = vi.fn();
    render(<Harness onOuterClose={onOuterClose} />);
    fireEvent.click(screen.getByText('abrir interno'));
    expect(screen.getByText('contenido interno')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('contenido interno')).not.toBeInTheDocument();
    expect(onOuterClose).not.toHaveBeenCalled();
  });
});
