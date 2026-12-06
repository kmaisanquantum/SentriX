import { StubAdapter, type IntegrationAdapter } from "./adapter";

// Phase 1 stub adapters. None are implemented and none can report CONNECTED.
class FrigateAdapter extends StubAdapter {
  readonly key = "frigate";
  readonly name = "Frigate CCTV";
}
class TraccarAdapter extends StubAdapter {
  readonly key = "traccar";
  readonly name = "Traccar GPS Tracking";
}
class DronesAdapter extends StubAdapter {
  readonly key = "drones";
  readonly name = "Drone Systems";
}
class GuardPatrolAdapter extends StubAdapter {
  readonly key = "guard-patrol";
  readonly name = "Guard & Patrol Management";
}
class ExternalApiAdapter extends StubAdapter {
  readonly key = "external-api";
  readonly name = "External APIs";
}

export function createStubAdapters(): IntegrationAdapter[] {
  return [
    new FrigateAdapter(),
    new TraccarAdapter(),
    new DronesAdapter(),
    new GuardPatrolAdapter(),
    new ExternalApiAdapter(),
  ];
}
