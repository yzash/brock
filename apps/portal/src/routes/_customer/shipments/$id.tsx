import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { PagedList } from '@/components/data-list';
import {
  Button,
  buttonClass,
  Card,
  Empty,
  Loading,
  PageTitle,
  Problem,
  Progress,
  ShipmentStatus,
} from '@/components/ui';
import {
  CustomerDocumentActions,
  CustomerUpload,
  documentColumns,
  fetchDocuments,
} from '@/features/document-list';
import { shipmentQuery } from '@/features/queries';
import {
  ContainerList,
  CustomsFacts,
  LegFacts,
  LegTitle,
  Overview,
  Reference,
  route,
  ScheduleCard,
  Timeline,
  VesselCard,
} from '@/features/shipment-parts';
import { progress } from '@/lib/format';
import { useSession } from '@/lib/session';

export const Route = createFileRoute('/_customer/shipments/$id')({ component: Shipment });

function Shipment() {
  const { id } = Route.useParams();
  const { can } = useSession();
  const { data: shipment, error, isPending } = useQuery(shipmentQuery(id));
  const [uploading, setUploading] = useState(false);
  if (error) return <Problem error={error} />;
  if (isPending) return <Loading />;
  if (!shipment) return <Empty>This shipment was not found. It may belong to another account.</Empty>;
  return (
    <>
      <Link to="/shipments" className="link mb-4 inline-block">
        All shipments
      </Link>
      <PageTitle title={shipment.product} action={<ShipmentStatus status={shipment.status} />}>
        <Reference>{shipment.reference}</Reference>, {route(shipment)}
      </PageTitle>
      {shipment.status_reason && ['on_hold', 'cancelled'].includes(shipment.status) && (
        <p className="mb-4 rounded-input bg-danger-tint px-4 py-3 text-danger-deep">
          {shipment.status_reason}
        </p>
      )}
      <Progress value={progress(shipment.milestones)} label="Progress of the shipment" />

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-5">
        <Card title="Milestones" className="lg:col-span-2 lg:row-span-3">
          <Timeline milestones={shipment.milestones} />
        </Card>
        <div className="space-y-4 lg:col-span-3">
          <ScheduleCard shipment={shipment} />
          <VesselCard shipment={shipment} />
          <Card title="Cargo and booking">
            <Overview shipment={shipment} />
          </Card>
          <Card title="Customs">
            <CustomsFacts shipment={shipment} />
          </Card>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {shipment.mode !== 'bulk_vessel' && (
          <Card title="Containers">
            <ContainerList shipment={shipment} />
          </Card>
        )}
        {shipment.transport_legs.length > 0 && (
          <Card title="Inland transport">
            <div className="space-y-6">
              {shipment.transport_legs.map((leg) => (
                <div key={leg.id}>
                  <LegTitle leg={leg} />
                  <LegFacts leg={leg} unit={shipment.quantity_unit} />
                </div>
              ))}
            </div>
          </Card>
        )}
        <Card
          title="Documents"
          action={
            can('customer') && (
              <Button variant="secondary" onClick={() => setUploading(true)}>
                Upload a document
              </Button>
            )
          }
        >
          <PagedList
            label="Documents"
            queryKey={['documents', { shipment: id }]}
            fetchPage={(from, to) => fetchDocuments({ shipment: id }, from, to)}
            empty="Documents appear here as they are issued, starting with the contract and ending with the final set."
            columns={[
              ...documentColumns,
              { header: 'Action', cell: (row) => <CustomerDocumentActions document={row} /> },
            ]}
          />
        </Card>
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>Something not right with this shipment?</p>
            <Link to="/support" search={{ shipment: id }} className={buttonClass('secondary')}>
              Raise a query
            </Link>
          </div>
        </Card>
      </div>
      {uploading && <CustomerUpload shipmentId={id} onClose={() => setUploading(false)} />}
    </>
  );
}
