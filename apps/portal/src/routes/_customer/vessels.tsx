import { createFileRoute } from '@tanstack/react-router';
import { PagedList } from '@/components/data-list';
import { PageTitle } from '@/components/ui';
import { ACTIVE } from '@/features/queries';
import { Reference, ShipmentLink } from '@/features/shipment-parts';
import { formatDate, vesselUrl } from '@/lib/format';
import { okPage, supabase } from '@/lib/supabase';

export const Route = createFileRoute('/_customer/vessels')({ component: Vessels });

function Vessels() {
  return (
    <>
      <PageTitle
        title={
          <>
            Vessel <em>information</em>
          </>
        }
      >
        Live position opens a public tracking site. A ship far from the coast may show an old position.
      </PageTitle>
      <PagedList
        label="Vessels on active shipments"
        queryKey={['vessels']}
        fetchPage={(from, to) =>
          okPage(
            supabase
              .from('shipments')
              .select('*', { count: 'exact' })
              .in('status', [...ACTIVE])
              .not('vessel_name', 'is', null)
              .order('eta')
              .range(from, to),
          )
        }
        empty="Vessels appear here once a ship is nominated for your cargo."
        columns={[
          { header: 'Vessel', cell: (row) => <span className="font-medium">{row.vessel_name}</span> },
          {
            header: 'IMO',
            cell: (row) => (row.vessel_imo ? <Reference>{row.vessel_imo}</Reference> : 'Not set'),
          },
          { header: 'Voyage', cell: (row) => row.voyage ?? 'Not set' },
          { header: 'Shipment', cell: (row) => <ShipmentLink id={row.id} reference={row.reference} /> },
          { header: 'Load port', cell: (row) => row.load_port ?? 'Not set' },
          { header: 'Discharge port', cell: (row) => row.discharge_port ?? 'Not set' },
          { header: 'ETD', cell: (row) => formatDate(row.etd) },
          { header: 'ETA', cell: (row) => formatDate(row.eta) },
          { header: 'Sailed', cell: (row) => formatDate(row.sailed_on, 'Not yet') },
          { header: 'Arrived', cell: (row) => formatDate(row.arrived_on, 'Not yet') },
          {
            header: 'Position',
            cell: (row) =>
              row.vessel_imo ? (
                <a
                  href={vesselUrl(row.vessel_imo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  View live position
                </a>
              ) : (
                'Needs an IMO number'
              ),
          },
        ]}
      />
    </>
  );
}
