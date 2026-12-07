import { useCallback, useEffect, useMemo, useState } from "react";
import { type Area, clampZoom, inView, panCenter, viewArea } from "../../features/business/model.ts";

/** Zoom and position of the results map. Starts on the search circle and goes back to it when the search changes. */
export function useMapView(area: Area) {
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ lat: area.lat, lon: area.lon });

  useEffect(() => {
    setZoom(1);
    setCenter({ lat: area.lat, lon: area.lon });
  }, [area.lat, area.lon, area.radiusM]);

  const view = useMemo(() => viewArea(area, zoom, center), [area, zoom, center]);
  const zoomBy = useCallback((factor: number) => setZoom((z) => clampZoom(z * factor)), []);
  const panBy = useCallback(
    (dx: number, dy: number) => setCenter((c) => panCenter({ ...view, lat: c.lat, lon: c.lon }, dx, dy)),
    [view],
  );
  const reset = useCallback(() => {
    setZoom(1);
    setCenter({ lat: area.lat, lon: area.lon });
  }, [area.lat, area.lon]);
  /** Moves the map to a place only when it is not already visible. */
  const reveal = useCallback(
    (lat: number, lon: number) => {
      if (!inView(lat, lon, view)) setCenter({ lat, lon });
    },
    [view],
  );
  return { view, zoom, zoomBy, panBy, reset, reveal };
}
