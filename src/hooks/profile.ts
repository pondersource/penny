import { getThing, ThingPersisted } from "@inrupt/solid-client";
import { useSessionInfo } from "./sessionInfo";
import { useProfileDoc } from "./profileDoc";

export function useProfile(): {
  data: ThingPersisted;
} | null {
  const sessionInfo = useSessionInfo();
  const profileDoc = useProfileDoc();

  if (!profileDoc?.data || typeof sessionInfo?.webId === "undefined") {
    return null;
  }

  const profile = getThing(profileDoc.data, sessionInfo.webId);
  if (profile === null) {
    return null;
  }

  return {
    data: profile,
  };
}
