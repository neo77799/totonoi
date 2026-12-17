import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Mode } from "../records/types";
import { readProfile, type Profile } from "./model";

const storageKey = (mode: Mode) => `totonoiri-profile-v1-${mode}`;

function load(mode: Mode) {
  try {
    return readProfile(window.localStorage.getItem(storageKey(mode)));
  } catch {
    return {};
  }
}

type Profiles = Record<Mode, Profile>;
export const ProfileContext = createContext<Profile>({});
export const useProfile = () => useContext(ProfileContext);

export function useProfileSettings(mode: Mode) {
  const [profiles, setProfiles] = useState<Profiles>(() => ({ prod: load("prod"), test: load("test") }));
  const current = useRef(profiles);

  function replace(target: Mode, profile: Profile) {
    current.current = { ...current.current, [target]: profile };
    setProfiles(current.current);
  }

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey("prod")) replace("prod", readProfile(event.newValue));
      if (event.key === storageKey("test")) replace("test", readProfile(event.newValue));
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function update(patch: Partial<Profile>) {
    const profile = { ...current.current[mode], ...patch };
    try {
      window.localStorage.setItem(storageKey(mode), JSON.stringify(profile));
    } catch {
      // Keep the preferences available for the current page if browser storage is blocked.
    }
    replace(mode, profile);
  }

  function resetTest() {
    try {
      window.localStorage.removeItem(storageKey("test"));
    } catch { /* A blocked browser store cannot be cleared from this page. */ }
    replace("test", {});
  }

  return { profile: profiles[mode], update, resetTest };
}
