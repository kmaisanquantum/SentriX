"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";

export type SiteMapPoint = {
  id: string;
  name: string;
  reference: string;
  latitude: number;
  longitude: number;
  customerName: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function SitesMap({ points }: { points: SiteMapPoint[] }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const maplibregl = (await import("maplibre-gl")).default;
      if (cancelled || !container.current) return;

      const center: [number, number] = points.length ? [points[0]!.longitude, points[0]!.latitude] : [28.0473, -26.2041];

      const map = new maplibregl.Map({
        container: container.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: "raster",
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              attribution: "© OpenStreetMap contributors",
            },
          },
          layers: [{ id: "osm-tiles", type: "raster", source: "osm" }],
        },
        center,
        zoom: points.length ? 9 : 4,
      });

      map.addControl(new maplibregl.NavigationControl(), "top-right");
      mapRef.current = map;

      for (const p of points) {
        new maplibregl.Marker()
          .setLngLat([p.longitude, p.latitude])
          .setPopup(
            new maplibregl.Popup({ offset: 18 }).setHTML(
              `<strong>${escapeHtml(p.name)}</strong><br/><span style="color:#64748b">${escapeHtml(
                p.customerName,
              )} · ${escapeHtml(p.reference)}</span>`,
            ),
          )
          .addTo(map);
      }

      if (points.length > 1) {
        const bounds = new maplibregl.LngLatBounds();
        for (const p of points) bounds.extend([p.longitude, p.latitude]);
        map.fitBounds(bounds, { padding: 50, maxZoom: 14, duration: 0 });
      }
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [points]);

  return <div ref={container} className="h-80 w-full rounded-lg border border-slate-200" />;
}

export function SitesMapFallback() {
  return (
    <div className="flex h-80 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-400">
      Loading map…
    </div>
  );
}
