import { useCallback, useEffect, useRef, useState } from "react";
import { BusinessApiError, cancelScan, fetchScan, startScan } from "../../features/business/api.ts";
import { isFinal, type Place, type Scan } from "../../features/business/model.ts";

const POLL_MS = 1500;

/** Runs one scan and keeps polling it until it ends. The scan row on the server is the source of truth. */
export function useScan() {
  const [scan, setScan] = useState<Scan | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [error, setError] = useState("");
  const timer = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const poll = useCallback(async (id: string) => {
    try {
      const answer = await fetchScan(id);
      setScan(answer.scan);
      setPlaces(answer.places);
      if (!isFinal(answer.scan.status)) timer.current = window.setTimeout(() => void poll(id), POLL_MS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao ler a busca.");
    }
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(
    async (request: unknown) => {
      stop();
      setError("");
      setPlaces([]);
      try {
        const created = await startScan(request);
        setScan(created);
        void poll(created.id);
        return true;
      } catch (e) {
        setError(e instanceof BusinessApiError ? e.message : "Não foi possível iniciar a busca.");
        return false;
      }
    },
    [poll, stop],
  );

  const cancel = useCallback(async () => {
    if (!scan) return;
    try {
      setScan(await cancelScan(scan.id));
      stop();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível cancelar.");
    }
  }, [scan, stop]);

  const reload = useCallback(() => (scan ? poll(scan.id) : Promise.resolve()), [scan, poll]);
  return { scan, places, error, start, cancel, reload };
}
