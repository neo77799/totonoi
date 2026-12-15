import { useEffect, useState } from "react";

const hideOnOpenKey = "totonoiri-hide-on-open";

function readHideOnOpen() {
  try {
    return localStorage.getItem(hideOnOpenKey) === "1";
  } catch {
    return false;
  }
}

export function usePrivacy() {
  const [hideOnOpen, setHideOnOpen] = useState(readHideOnOpen);
  const [hidden, setHidden] = useState(readHideOnOpen);

  useEffect(() => {
    const onVisibility = () => { if (hideOnOpen && document.hidden) setHidden(true); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [hideOnOpen]);
  const changeHideOnOpen = (v: boolean) => {
    setHideOnOpen(v);
    try { localStorage.setItem(hideOnOpenKey, v ? "1" : "0"); } catch { /* 保存できなくても設定自体は有効 */ }
  };

  return { hideOnOpen, hidden, setHidden, changeHideOnOpen };
}
