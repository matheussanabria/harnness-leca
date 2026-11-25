// Loads and saves the project business profile (EP-26.02) for the carousel editor and keeps its prompt summary.
// A missing or unreachable profile never blocks the editor: it only turns the brand and chat extras off.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BoardApiError } from "../../features/canvas/apiBase.ts";
import type { BusinessProfile, ProfileApi } from "../../features/carousel/profileApi.ts";
import { profilePrompt } from "../../features/carousel/profilePrompt.ts";

export interface BusinessProfileState {
  status: "loading" | "ready" | "error";
  profile: BusinessProfile | null;
  template: BusinessProfile | null;
  summary: string;
  saving: boolean;
  save: (profile: BusinessProfile) => Promise<string>;
}

/** Returns "" on success, or the message to show. */
export function useBusinessProfile(api: ProfileApi): BusinessProfileState {
  const [status, setStatus] = useState<BusinessProfileState["status"]>("loading");
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [template, setTemplate] = useState<BusinessProfile | null>(null);
  const [rev, setRev] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    api
      .getProfile()
      .then((state) => {
        if (!live) return;
        setProfile(state.profile);
        setRev(state.rev);
        setTemplate(state.template);
        setStatus("ready");
      })
      .catch(() => live && setStatus("error"));
    return () => {
      live = false;
    };
  }, [api]);

  const save = useCallback(
    async (next: BusinessProfile): Promise<string> => {
      setSaving(true);
      try {
        const saved = await api.saveProfile(next, rev);
        setProfile(saved.profile);
        setRev(saved.rev);
        return "";
      } catch (error) {
        const failure = error as BoardApiError;
        if (failure?.isConflict) {
          const fresh = await api.getProfile().catch(() => null);
          if (fresh) {
            setProfile(fresh.profile);
            setRev(fresh.rev);
          }
          return "O perfil mudou em outro lugar. Carreguei a versão salva; refaça a alteração.";
        }
        return `Perfil não salvo: ${failure instanceof Error ? failure.message : String(error)}`;
      } finally {
        setSaving(false);
      }
    },
    [api, rev],
  );

  const summary = useMemo(() => profilePrompt(profile), [profile]);
  return { status, profile, template, summary, saving, save };
}
