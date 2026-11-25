// Client of the business-profile endpoints (EP-26.02): GET and POST /api/business-profile?project=<slug>.
// The profile is plain JSON validated by the server; `rev` is a content hash used for conflicts. Fetch is injectable.
import { createCanvasHttp, type FetchLike } from "../canvas/apiBase.ts";

export type BusinessProfile = Record<string, unknown>;

export interface ProfileState {
  profile: BusinessProfile | null;
  rev: string | null;
  template: BusinessProfile;
}

export interface ProfileApi {
  getProfile(): Promise<ProfileState>;
  /** `baseRev` null creates the file; a stale rev answers 409 (BoardApiError.isConflict). */
  saveProfile(profile: BusinessProfile, baseRev: string | null): Promise<{ profile: BusinessProfile; rev: string }>;
}

export function createProfileHttp(project: string, fetchImpl?: FetchLike): ProfileApi {
  const { json, send } = createCanvasHttp(project, fetchImpl);
  const url = `/api/business-profile?project=${encodeURIComponent(project)}`;
  return {
    getProfile: () => json<ProfileState>(url),
    saveProfile: (profile, baseRev) => json(url, send("POST", { profile, baseRev })),
  };
}
