import type { Preferences } from "../support/surveyFlow";
import type { Mood } from "../mascot/types";
import type { CounselingAnswers } from "./useCounseling";
import type { CounselingChoice } from "./content";

export type CounselingHandoff = {
  recommendation: { reason: string; mood: Mood; preferences: Preferences };
  urge: number | null;
  otomoId?: string | null;
};

export function counselingRatingKey(field: string): keyof CounselingAnswers | null {
  switch (field) {
    case "mood":
    case "sleep":
    case "fatigue":
    case "condition":
    case "urge":
      return field;
    default:
      return null;
  }
}

export type CounselingVote = { questionId: string; field: string; choice: CounselingChoice };

const guideIntents: Record<string, Record<string, string> | undefined> = {
  B06: { rest: "rest", water: "step", reschedule: "step", note: "record" },
  M03: { pause: "rest", listen: "listen", note: "record" },
  M04: { note: "step", small: "step", talk: "step", none: "neutral" },
  U03: { rest: "rest", warm: "warm", consider: "consider", note: "record" },
  U06: { rest: "rest", warm: "warm", consider: "consider", done: "finish", skip: "neutral" },
  H03: { rest: "rest", status: "status", plan: "plan", note: "record" },
  H04: { settings: "settings", reason: "step", no: "neutral" },
  T06: { rest: "rest", warm: "warm", consider: "consider", note: "record", none: "neutral" },
};

const energies = ["enough", "tired", "unwell", "unknown"];
const wantsReadiness = ["warm", "consider"];
const duringHold = ["warm", "consider", "plan"];

export function readCounselingResult(votes: readonly CounselingVote[], answers: CounselingAnswers, hold: boolean, rested: boolean) {
  const recent = [...votes].reverse();
  const lastIntent = recent.find(({ questionId, choice }) => questionId !== "R01" && (
    choice.intent && !energies.includes(choice.intent) || guideIntents[questionId]?.[choice.id]
  ));
  const intent = lastIntent?.choice.intent ?? (lastIntent ? guideIntents[lastIntent.questionId]?.[lastIntent.choice.id] : undefined);
  const goal = recent.find(({ questionId, field }) => questionId === "R01" || field === "after_rest_intent")?.choice.id;
  const lastEnergy = recent.find(({ field, choice }) => field === "energy_check" ||
    field === "URGE-08_need" && choice.intent && energies.includes(choice.intent));
  const energy = lastEnergy?.choice.intent ?? lastEnergy?.choice.id;
  const severeCondition = answers.condition != null && answers.condition <= 2;
  const highFatigue = answers.fatigue != null && answers.fatigue >= 4;
  const enough = energy === "enough" || (energy == null || energy === "skip")
    && answers.condition != null && answers.condition >= 3 && answers.fatigue != null && answers.fatigue <= 3;

  if (goal === "finish" || intent === "finish") return "CLOSE";
  if (goal === "listen" || intent === "listen") return "LISTEN";
  if (goal === "record" || intent === "record") return "RECORD";
  if (severeCondition || energy === "tired" || energy === "unwell" || (energy == null || energy === "skip") && highFatigue || intent === "rest") {
    return rested ? "PAUSE" : "REST";
  }
  if (intent === "status" || intent === "settings") return "HOLD_VIEW";
  if (intent === "history") return "REVIEW_HISTORY";
  if (hold && intent && duringHold.includes(intent)) return "HOLD_PREP";
  if (intent === "plan") return "PLAN_NEXT";
  if (intent && wantsReadiness.includes(intent) && !enough) return energy === "unknown" ? "NEUTRAL" : "ASK_ENERGY";
  if (intent === "consider") return "SUPPORT";
  if (intent === "warm") return "WARM";
  if (intent === "step") return "SMALL_STEP";
  return "NEUTRAL";
}

export function smallStepLine(votes: readonly CounselingVote[]) {
  const options: Record<string, string | undefined> = {
    "B06/water": "SMALL_WATER", "B06/reschedule": "SMALL_RESCHEDULE",
    "M04/note": "SMALL_NOTE", "M04/talk": "SMALL_TALK", "H04/reason": "SMALL_REASON",
  };
  const step = [...votes].reverse().find(({ questionId, choice }) => choice.intent === "step" || options[`${questionId}/${choice.id}`]);
  return step ? options[`${step.questionId}/${step.choice.id}`] : undefined;
}
