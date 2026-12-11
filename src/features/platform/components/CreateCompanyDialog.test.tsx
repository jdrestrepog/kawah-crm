import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CreateCompanyDialog } from './CreateCompanyDialog';

const createCompany = vi.fn();
vi.mock('../api/platform-api', () => ({
  createCompany: (...args: unknown[]) => createCompany(...args),
  platformKeys: { companies: () => ['platform', 'companies'] },
}));

function setup() {
  const onCreated = vi.fn();
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreateCompanyDialog open onClose={onClose} onCreated={onCreated} />
    </QueryClientProvider>,
  );
  return { onCreated, onClose };
}

describe('CreateCompanyDialog', () => {
  it('muestra errores en español si se envía vacío', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Crear empresa' }));
    expect(await screen.findByText('Escribe el nombre de la empresa')).toBeInTheDocument();
    expect(screen.getByText('Correo no válido')).toBeInTheDocument();
    expect(createCompany).not.toHaveBeenCalled();
  });

  it('crea la empresa y avisa si el admin quedó vinculado', async () => {
    createCompany.mockResolvedValueOnce({
      company_id: 'c1',
      invitation_id: 'i1',
      admin_linked: false,
    });
    const { onCreated, onClose } = setup();
    fireEvent.change(screen.getByLabelText('Nombre de la empresa'), {
      target: { value: 'Café Central' },
    });
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana Pérez' } });
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@cafe.co' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear empresa' }));

    await waitFor(() =>
      expect(onCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Café Central',
          email: 'ana@cafe.co',
          adminName: 'Ana Pérez',
          linked: false,
        }),
      ),
    );
    expect(createCompany.mock.calls[0][0]).toMatchObject({ name: 'Café Central', nit: null });
    expect(onClose).toHaveBeenCalled();
  });
});
