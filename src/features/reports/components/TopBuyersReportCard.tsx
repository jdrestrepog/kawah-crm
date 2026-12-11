import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { formatCOP } from '@/lib/format';
import { supabase } from '@/lib/supabase';

const topBuyerRowSchema = z.object({
  account_id: z.string(),
  source_system: z.enum(['kawahpos', 'kawahtech']),
  total_spent_cop: z.number(),
  purchase_count: z.number(),
  avg_ticket_cop: z.number(),
  accounts: z.object({ name: z.string() }).nullable(),
});

type TopBuyerRow = z.infer<typeof topBuyerRowSchema>;

export function TopBuyersReportCard({ companyId }: { companyId: string }) {
  const query = useQuery({
    queryKey: ['reports', 'top_buyers', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<TopBuyerRow[]> => {
      const fromFn = supabase.from.bind(supabase) as unknown as (table: string) => {
        select: (cols: string) => {
          order: (col: string, opts: { ascending: boolean }) => {
            limit: (n: number) => Promise<{
              data: unknown;
              error: { message: string } | null;
            }>;
          };
        };
      };
      const { data, error } = await fromFn('account_purchase_summaries')
        .select('account_id, source_system, total_spent_cop, purchase_count, avg_ticket_cop, accounts(name)')
        .order('total_spent_cop', { ascending: false })
        .limit(10);
      if (error) throw new Error(error.message);
      return z.array(topBuyerRowSchema).parse(data ?? []);
    },
  });

  const rows = query.data ?? [];

  return (
    <Card className="p-6 space-y-4">
      <div>
        <h2 className="text-[20px] font-semibold text-foreground">Clientes con más compras</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Top 10 cuentas por total comprado en KawahPOS y Kawah Tech.
        </p>
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aún no hay compras POS sincronizadas para mostrar el ranking.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Cuenta</th>
                <th className="py-2 px-3">Origen</th>
                <th className="py-2 px-3 text-right">Compras</th>
                <th className="py-2 px-3 text-right">Ticket prom.</th>
                <th className="py-2 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={`${r.account_id}-${r.source_system}`}>
                  <td className="py-2.5 pr-3 font-medium">
                    <Link to={`/cuentas/${r.account_id}`} className="text-brand hover:underline">
                      {r.accounts?.name ?? r.account_id}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-muted-foreground">
                    {r.source_system === 'kawahpos' ? 'KawahPOS' : 'Kawah Tech'}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{r.purchase_count}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    {formatCOP(r.avg_ticket_cop)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-semibold tabular-nums">
                    {formatCOP(r.total_spent_cop)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
