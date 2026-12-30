import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Card, Empty, Loading, PageTitle, Problem, Progress } from '@/components/ui';
import { DownloadButton } from '@/features/document-list';
import { LegFacts, LegTitle, ShipmentLink } from '@/features/shipment-parts';
import { formatQuantity } from '@/lib/format';
import { ok, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/_customer/transport')({ component: Transport });

function Transport() {
  const { data, error } = useQuery({
    queryKey: ['transport'],
    queryFn: async () => {
      const rows = await ok(
        supabase
          .from('shipments')
          .select('*, transport_legs(*, documents(id, title))')
          .neq('status', 'cancelled')
          .order('created_at', { ascending: false })
          .order('created_at', { referencedTable: 'transport_legs' })
          .limit(100),
      );
      return rows.filter((row) => row.transport_legs.length > 0 || row.quantity_moved_to_port !== null);
    },
  });
  return (
    <>
      <PageTitle
        title={
          <>
            Inland <em>transportation</em>
          </>
        }
      />
      <Problem error={error} />
      {!data && !error && <Loading />}
      {data?.length === 0 && (
        <Empty>Truck and LR details appear here once your cargo starts moving to or from the port.</Empty>
      )}
      <div className="space-y-4">
        {data?.map((shipment) => (
          <Card key={shipment.id}>
            <p className="mb-4">
              <ShipmentLink id={shipment.id} reference={shipment.reference} /> {shipment.product}
            </p>
            {shipment.quantity_moved_to_port !== null && (
              <div className="mb-6">
                <p className="mb-2">
                  Moved to port: {formatQuantity(shipment.quantity_moved_to_port, shipment.quantity_unit)} of{' '}
                  {formatQuantity(shipment.quantity, shipment.quantity_unit)}
                </p>
                <Progress
                  label="Quantity moved to port"
                  value={Math.min(
                    100,
                    Math.round((shipment.quantity_moved_to_port / shipment.quantity) * 100),
                  )}
                />
              </div>
            )}
            <div className="space-y-6">
              {shipment.transport_legs.map((leg) => (
                <div key={leg.id}>
                  <LegTitle leg={leg} />
                  <LegFacts leg={leg} unit={shipment.quantity_unit} />
                  {leg.documents && (
                    <div className="mt-4">
                      <DownloadButton document={leg.documents} label="LR copy" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
