import { allowsOtomo } from "../../../server/src/record-companion";
import type { OtomoItem } from "../otomo/model";
import type { Profile } from "../profile/model";
import type { RecordItem } from "../records/types";
import type { Setup } from "./model";
import { methodsFor, type Preferences } from "./surveyFlow";

export type SuggestionTarget = "method" | "inspiration" | "review";
export type PlanSuggestion = {
  method?: string;
  otomo?: OtomoItem;
  reason: string;
};

const recentChoices = 12;

function rankedChoices<T>(records: readonly RecordItem[], read: (record: RecordItem) => T | undefined) {
  const ranked = new Map<T, number>();
  let count = 0;
  for (const record of records) {
    const choice = read(record);
    if (choice === undefined) continue;
    ranked.set(choice, (ranked.get(choice) ?? 0) + 1);
    if (++count === recentChoices) break;
  }
  // Stable sorting leaves the more recent choice first when counts match.
  return [...ranked].sort((a, b) => b[1] - a[1]).map(([choice]) => choice);
}

export function suggestionFields(setup: Setup, target: SuggestionTarget) {
  return {
    method: target !== "inspiration" && !setup.method && methodsFor(setup.partner).length > 0,
    otomo: target !== "method" && allowsOtomo(setup.partner) && !setup.otomoId && !setup.otomoLabel && !setup.inspiration,
  };
}

export function suggestPlan(setup: Setup, target: SuggestionTarget, preferences: Preferences,
  records: readonly RecordItem[], items: readonly OtomoItem[], usualOtomo?: Profile["otomo"]) {
  const fields = suggestionFields(setup, target);
  const recent = [...records].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  const methodChoices = fields.method ? methodsFor(setup.partner) : [];
  const sameCompany = recent.filter((record) => record.partner === setup.partner &&
    (setup.partner !== "partner" || (record.companionKind ?? null) === (setup.companionKind ?? null)));
  const methods = rankedChoices(sameCompany, ({ method }) => method && methodChoices.includes(method) ? method : undefined);
  const alternativeMethod = methods[1] ?? (methods[0] ? methodChoices.find((method) => method !== methods[0]) : undefined);

  const visible = fields.otomo ? items.filter(({ hidden }) => !hidden) : [];
  const byId = new Map(visible.map((item) => [item.id, item]));
  const otomoHistory = recent.filter((record) => allowsOtomo(record.partner) && (setup.partner == null || record.partner === setup.partner));
  const familiar = rankedChoices(otomoHistory, ({ otomoId }) => otomoId ? byId.get(otomoId) : undefined);
  const isShort = preferences.pace === "short" || (preferences.minutes != null && preferences.minutes <= 10);
  const imagination = isShort ? visible.find(({ reaction }) => reaction === "imagination") : undefined;
  const otomos = [...new Set([...familiar, ...(imagination ? [imagination] : []), ...visible])];
  if (usualOtomo === "different" && familiar.length) {
    const different = otomos.findIndex((item) => !familiar.includes(item));
    if (different > 0) {
      const [candidate] = otomos.splice(different, 1);
      if (candidate) otomos.unshift(candidate);
    }
  }

  const proposal = (method?: string, otomo?: OtomoItem): PlanSuggestion | undefined => {
    if (!method && !otomo) return;
    const reason = [
      method && (methods.includes(method) ? "方法は、前にも選んでたものだよ。" : "方法は、別の候補を持ってきたよ。"),
      otomo && (familiar.includes(otomo) ? "おともは、前にも選んでたものにしてみる？"
        : otomo === imagination ? "短めの予定なら、準備なしで選べるおともはどう？"
          : "今選べるおともから、ひとつ持ってきたよ。"),
    ].filter(Boolean).join("");
    return { method, otomo, reason };
  };

  return {
    first: proposal(methods[0], otomos[0]),
    alternative: alternativeMethod || otomos[1] ? proposal(alternativeMethod ?? methods[0], otomos[1] ?? otomos[0]) : undefined,
    manualMethods: methods.length ? [] : methodChoices,
  };
}

export function suggestionPatch({ method, otomo }: PlanSuggestion): Partial<Setup> {
  return {
    ...(method && { method }),
    ...(otomo && { inspiration: null, otomoId: otomo.id, otomoLabel: otomo.name }),
  };
}
