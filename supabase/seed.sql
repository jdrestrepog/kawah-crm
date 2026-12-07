-- Seed mínimo de desarrollo local (no se ejecuta en PROD)
INSERT INTO public.companies (id, name, nit)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Kawah', '901234567'),
  ('22222222-2222-2222-2222-222222222222', 'Restaurante Demo', '900987654')
ON CONFLICT (id) DO NOTHING;
