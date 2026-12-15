import { useMemo } from "react";
import type { Mood } from "../../mascot/types";
import type { RecordItem } from "../../records/types";
import { visitHistory } from "../checkIn";
import { remaining } from "../model";
import catalog from "./catalog.json";

export type Scene = keyof typeof catalog.scenes;
export type Dialogue = { text: string; mood: Mood };
type Variables = { otomo?: string; days?: number | null; remaining?: string };

// Remember the last line in each scene so revisiting it immediately shows a
// different candidate. Only the line index is retained.
const previous = new Map<string, number>();

function select(key: string, lines: string[][], hasOtomo: boolean, hasDays: boolean, hasRemaining: boolean): Dialogue | undefined {
  const last = previous.get(key);
  const choices: number[] = [];
  for (const [index, line] of lines.entries()) {
    const text = line[1] ?? "";
    if (text.includes("{otomo}") && !hasOtomo || text.includes("{days}") && !hasDays ||
        text.includes("{remaining}") && !hasRemaining) continue;
    choices.push(index);
  }
  if (!choices.length) return;
  const options = choices.length > 1 ? choices.filter((index) => index !== last) : choices;
  const index = options[Math.floor(Math.random() * options.length)]!;
  const [mood, text] = lines[index]!;
  previous.set(key, index);
  return { mood: mood as Mood, text: text! };
}

function fill(candidate: Dialogue | undefined, variables: Variables) {
  if (!candidate) return;
  const text = candidate.text
    .replaceAll("すたーと", "スタート")
    .replace(/\{(otomo|days|remaining)\}/g, (_, name: keyof Variables) => String(variables[name]));
  return { ...candidate, text };
}

export function pickDialogue(scene: Scene, variables: Variables = {}): Dialogue | undefined {
  return fill(select(scene, catalog.scenes[scene], !!variables.otomo, variables.days != null, !!variables.remaining), variables);
}

export function useDialogue(scene: Scene, variables: Variables = {}) {
  const hasOtomo = !!variables.otomo;
  const hasDays = variables.days != null;
  const hasRemaining = !!variables.remaining;
  const candidate = useMemo(
    () => select(scene, catalog.scenes[scene], hasOtomo, hasDays, hasRemaining),
    [scene, hasOtomo, hasDays, hasRemaining],
  );
  return fill(candidate, variables);
}

export function praiseDialogue(amount?: number | null, pleasure?: number | null): Dialogue | undefined {
  const key = `${amount ?? 0}:${pleasure ?? 0}` as keyof typeof catalog.praise;
  const candidates = catalog.praise[key];
  return candidates ? select(`praise:${key}`, candidates, false, false, false) : undefined;
}

export function entranceDialogue(records: readonly RecordItem[] | undefined, now: number, deadline?: number) {
  if (deadline != null && deadline > now) return pickDialogue("entranceHold", { remaining: remaining(deadline - now) });
  const { days } = visitHistory(records ?? [], now);
  const scene = !records ? "entrance" : days == null ? "entranceFirst" : days >= 7 ? "entranceAway" : "entrance";
  return pickDialogue(scene, { days });
}

export function reviewScene(count: number, days: number | null): Scene {
  if (count > 0) return "reviewToday";
  if (days != null && days >= 14) return "reviewLongGap";
  if (days != null && days >= 7) return "reviewAway";
  if (days != null && days >= 4) return "reviewGap";
  if (days != null && days >= 2) return "reviewShortGap";
  return "reviewRecent";
}

const otomoScenes: Record<string, Scene> = {
  audio: "otomoAudio", illustration: "otomoIllustration", manga: "otomoManga",
  photo_3d: "otomoPhoto", video: "otomoVideo", game: "otomoGame", text: "otomoText",
  imagination: "otomoImagination", custom: "otomoCustom",
};

export function otomoDialogue(reaction?: string, name?: string) {
  const scene = reaction && name ? otomoScenes[reaction] : undefined;
  return pickDialogue(scene ?? "otomoUnspecified", { otomo: name });
}
