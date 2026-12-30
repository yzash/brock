import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Card, Empty, Loading, PageTitle, Problem } from '@/components/ui';
import { DownloadButton } from '@/features/document-list';
import { CustomsFacts, ShipmentLink } from '@/features/shipment-parts';
import { ok, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/_customer/customs')({ component: Customs });

function Customs() {
  const { data, error } = useQuery({
    queryKey: ['customs'],
    queryFn: () =>
      ok(
        supabase
          .from('shipments')
          .select('*, documents(id, title, type, is_current)')
          .neq('status', 'cancelled')
          .in('documents.type', ['shipping_bill', 'bill_of_entry'])
          .eq('documents.is_current', true)
          .order('created_at', { ascending: false })
          .limit(50),
      ),
  });
  return (
    <>
      <PageTitle
        title={
          <>
            Customs <em>clearance</em>
          </>
        }
      />
      <Problem error={error} />
      {!data && !error && <Loading />}
      {data?.length === 0 && (
        <Empty>
          Customs details appear here once a Shipping Bill or Bill of Entry is filed for your shipment.
        </Empty>
      )}
      <div className="space-y-4">
        {data?.map((shipment) => (
          <Card key={shipment.id}>
            <div className="mb-4">
              <ShipmentLink id={shipment.id} reference={shipment.reference} /> {shipment.product}
              <span className="text-slate">
                , {shipment.direction === 'export' ? 'export from India' : 'import into India'}
              </span>
            </div>
            <CustomsFacts shipment={shipment} />
            {shipment.documents.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-3">
                {shipment.documents.map((document) => (
                  <DownloadButton key={document.id} document={document} label={document.title} />
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
