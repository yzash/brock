import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { SchemaForm } from '@/components/schema-form';
import { Card, Loading, PageTitle, Textarea } from '@/components/ui';
import { customerOptionsQuery } from '@/features/queries';
import { ShipmentSchema, shipmentFields } from '@/features/shipment-form';
import { parseContainers } from '@/lib/containers';
import { listSearch } from '@/lib/search';
import { type Insert, ok, supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export const Route = createFileRoute('/admin/shipments/new')({
  validateSearch: listSearch,
  component: NewShipment,
});

function NewShipment() {
  const { customer } = Route.useSearch();
  const navigate = useNavigate();
  const { save } = useAction();
  const { data: customers } = useQuery(customerOptionsQuery);
  const [containers, setContainers] = useState('');
  if (!customers) return <Loading />;
  return (
    <>
      <PageTitle title="New shipment">
        It is saved as a draft. The customer sees nothing until you publish it. Only the customer, product and
        quantity are needed to start.
      </PageTitle>
      <Card>
        <SchemaForm
          schema={ShipmentSchema}
          defaults={{ customer_id: customer ?? '', quantity_unit: 'MT' }}
          fields={shipmentFields({ customers, editing: false, published: false })}
          submitLabel="Save draft"
          onSubmit={async (values) => {
            const rows = parseContainers(containers);
            let id = '';
            await save(async () => {
              // The database gives the shipment its reference.
              const row: Insert<'shipments'> = { ...values, reference: '' };
              id = (await ok(supabase.from('shipments').insert(row).select('id').single())).id;
              if (rows.length) {
                await ok(
                  supabase.from('containers').insert(rows.map((item) => ({ ...item, shipment_id: id }))),
                );
              }
            }, 'Draft saved. Check it, then publish it to the customer.');
            await navigate({ to: '/admin/shipments/$id', params: { id } });
          }}
          footer={
            <Link to="/admin/shipments" className="link px-2 py-2.5">
              Cancel
            </Link>
          }
        >
          <h2 className="mt-8 border-t border-hairline pt-6 text-lg font-medium">Containers and transport</h2>
          <Textarea
            className="mt-4"
            label="Containers, one per line"
            value={containers}
            onChange={(event) => setContainers(event.target.value)}
            placeholder="ABCU1234567, 20GP, SEAL123, 24000, 22500"
            hint="Number, size, seal, gross kg, net kg. You can paste rows from a spreadsheet, or add them later. Truck and LR details are added on the next page."
          />
        </SchemaForm>
      </Card>
    </>
  );
}
