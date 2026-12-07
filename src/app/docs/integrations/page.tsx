import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shell/page-header";
import { Alert } from "@/components/ui/empty-state";

export const metadata = { title: "Integration documentation — SentriX" };

const integrations = [
  {
    id: "frigate",
    name: "Frigate CCTV",
    phase: "Phase 2",
    description:
      "Frigate will connect camera feeds, object-detection events and recorded clips to a company workspace. The adapter will authenticate against a Frigate server and expose events through SentriX.",
  },
  {
    id: "traccar",
    name: "Traccar GPS Tracking",
    phase: "Phase 3",
    description:
      "Traccar will provide vehicle and asset positions, trips and geofence events. The adapter will read from the Traccar REST API using a per-company server URL and credentials.",
  },
  {
    id: "guard-patrol",
    name: "Guard & Patrol Management",
    phase: "Phase 4",
    description:
      "Guard tours, check-ins and patrol incidents will be recorded against protected sites. This adapter will connect an external guard-management system or run natively inside SentriX.",
  },
  {
    id: "drones",
    name: "Drone Systems",
    phase: "Phase 5",
    description:
      "Drone telemetry and aerial surveillance will stream into SentriX. The adapter will ingest telemetry from a drone operations platform and link missions to sites and incidents.",
  },
  {
    id: "external-api",
    name: "External APIs",
    phase: "Future",
    description:
      "Webhooks and a public API will let customers and partners integrate SentriX with their own systems. API keys and scopes will be managed per company.",
  },
] as const;

export default function IntegrationDocsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <PageHeader
        title="Integration documentation"
        description="How SentriX will connect to external security systems. Phase 1 ships placeholders only."
      />

      <Alert tone="info" title="Phase 1 status">
        No integration is implemented or connected in Phase 1. These adapters exist so later phases can
        plug in without changing the core company, customer, site or user modules.
      </Alert>

      <div className="mt-6 space-y-4">
        {integrations.map((integration) => (
          <div key={integration.id} id={integration.id}>
            <Card>
              <CardHeader>
                <CardTitle>
                  {integration.name}{" "}
                  <span className="text-sm font-normal text-slate-400">({integration.phase})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600">{integration.description}</p>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
