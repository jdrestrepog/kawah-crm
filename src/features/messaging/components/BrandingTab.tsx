import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import {
  brandingKeys,
  companyBrandingQuery,
  getMissingMarketingBrandingFields,
  upsertCompanyBranding,
} from '../api/branding-api';

export function BrandingTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({ ...companyBrandingQuery(companyId), enabled: Boolean(companyId) });

  const [tradeName, setTradeName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [website, setWebsite] = useState('');
  const [businessHours, setBusinessHours] = useState('');
  const [signature, setSignature] = useState('');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const b = query.data;
    if (!b) return;
    queueMicrotask(() => {
      setTradeName(b.trade_name ?? '');
      setLegalName(b.legal_name ?? '');
      setTaxId(b.tax_id ?? '');
      setPhone(b.phone ?? '');
      setWhatsapp(b.whatsapp ?? '');
      setContactEmail(b.contact_email ?? '');
      setAddress(b.address ?? '');
      setCity(b.city ?? '');
      setWebsite(b.website ?? '');
      setBusinessHours(b.business_hours ?? '');
      setSignature(b.signature ?? '');
      setPrivacyPolicyUrl(b.privacy_policy_url ?? '');
    });
  }, [query.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      upsertCompanyBranding(companyId, {
        trade_name: tradeName.trim() || null,
        legal_name: legalName.trim() || null,
        tax_id: taxId.trim() || null,
        phone: phone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        contact_email: contactEmail.trim() || null,
        address: address.trim() || null,
        city: city.trim() || null,
        website: website.trim() || null,
        business_hours: businessHours.trim() || null,
        signature: signature.trim() || null,
        privacy_policy_url: privacyPolicyUrl.trim() || null,
      }),
    onSuccess: () => {
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: brandingKeys.company(companyId) });
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    saveMut.mutate();
  }

  const missingMarketing = getMissingMarketingBrandingFields({
    company_id: companyId,
    trade_name: tradeName,
    legal_name: legalName,
    tax_id: taxId,
    phone,
    whatsapp,
    contact_email: contactEmail,
    address,
    city,
    website,
    business_hours: businessHours,
    signature,
    privacy_policy_url: privacyPolicyUrl,
  });

  return (
    <Card className="p-6 space-y-6">
      <div>
        <h2 className="text-[20px] font-semibold text-foreground">Marca de la empresa</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Estos datos rellenan las variables de tus plantillas de WhatsApp y habilitan los envíos
          publicitarios.
        </p>
      </div>

      {missingMarketing.length > 0 && (
        <div className="flex items-start gap-2 rounded-control border border-state-risk/30 bg-state-risk/5 px-4 py-3 text-xs text-state-risk">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Faltan datos mínimos para envíos publicitarios (RF-56):{' '}
            <strong>{missingMarketing.join(', ')}</strong>.
          </span>
        </div>
      )}

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="brand-field-1"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Nombre comercial (&#123;empresa&#125;)
            </label>
            <input
              id="brand-field-1"
              type="text"
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-2"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Razón social
            </label>
            <input
              id="brand-field-2"
              type="text"
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-3"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              NIT
            </label>
            <input
              id="brand-field-3"
              type="text"
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 font-mono text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-4"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Correo de contacto
            </label>
            <input
              id="brand-field-4"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-5"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Teléfono (&#123;telefono_empresa&#125;)
            </label>
            <input
              id="brand-field-5"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-6"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              WhatsApp (&#123;whatsapp_empresa&#125;)
            </label>
            <input
              id="brand-field-6"
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-7"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Dirección (&#123;direccion&#125;)
            </label>
            <input
              id="brand-field-7"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-8"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Ciudad
            </label>
            <input
              id="brand-field-8"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-9"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Sitio web (&#123;sitio_web&#125;)
            </label>
            <input
              id="brand-field-9"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <label
              htmlFor="brand-field-10"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Horario de atención (&#123;horario&#125;)
            </label>
            <input
              id="brand-field-10"
              type="text"
              value={businessHours}
              onChange={(e) => setBusinessHours(e.target.value)}
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="brand-field-11"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Enlace a política de tratamiento de datos (Ley 1581)
            </label>
            <input
              id="brand-field-11"
              type="url"
              value={privacyPolicyUrl}
              onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
              placeholder="https://tuempresa.com/politica-datos"
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="brand-field-12"
              className="block text-xs font-semibold uppercase text-muted-foreground mb-1"
            >
              Firma por defecto (&#123;firma&#125;)
            </label>
            <textarea
              id="brand-field-12"
              rows={2}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="w-full rounded-control bg-muted p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          <div className="sm:col-span-2 flex items-center justify-between gap-3">
            {saved ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-state-won">
                <CheckCircle2 className="h-4 w-4" />
                Marca guardada.
              </span>
            ) : saveMut.isError ? (
              <span className="text-sm text-state-lost">{saveMut.error.message}</span>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={saveMut.isPending}>
              Guardar marca
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
