import type { ReactNode } from "react";
import { Totomaru } from "../mascot/Totomaru";
import {
  INSPIRATIONS, INSPIRATION_LABELS, METHODS_PARTNER, METHODS_SELF, URGE_LABELS,
} from "../records/labels";
import { card, secondaryButton, type Setup } from "./model";

export function Guide({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl"><Totomaru mood="normal" /></div>
      <p className="rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-sm leading-relaxed" role="status">{children}</p>
    </div>
  );
}

const questions = [
  "今日は、だれとととのう？",
  "どうやってととのう予定？",
  "おともにするものはある？",
  "いま、からだはどのくらい元気？",
  "いまのほてほて度はどのくらい？",
];

const energyLabels = ["", "まだこれから", "少し", "ほどほど", "元気", "かなり元気"];

export function methodsFor(partner: Setup["partner"]) {
  return partner === "self" ? METHODS_SELF.filter((method) => method !== "ゆめの中で") : partner === "partner" ? METHODS_PARTNER : [];
}

export function Survey({ step, setup, onChoice, onBack, onClose }: {
  step: number;
  setup: Setup;
  onChoice: (patch: Partial<Setup>) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const option = (label: string, patch: Partial<Setup>, selected: boolean) => (
    <button key={label} type="button" aria-pressed={selected} className={
      selected
        ? "w-full rounded-2xl bg-[var(--mint-soft)] px-4 py-3 text-left text-sm font-bold ring-2 ring-[var(--mint)]"
        : "w-full rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-left text-sm font-bold"
    } onClick={() => onChoice(patch)}>{label}</button>
  );
  const skip = (patch: Partial<Setup>) => option("決めずに進む", patch, false);
  const methods = methodsFor(setup.partner);

  return (
    <section className={card} aria-label="ととのいサポートのアンケート">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-[var(--dim)]">{step + 1} / 5</span>
        <button type="button" className={secondaryButton} onClick={onClose}>閉じる</button>
      </div>
      <Guide>{questions[step]}</Guide>
      <div className="mt-4 grid gap-2">
        {step === 0 && (
          <>
            {option("ひとり", { partner: "self", method: setup.partner === "self" ? setup.method : null }, setup.partner === "self")}
            {option("相手と", { partner: "partner", method: setup.partner === "partner" ? setup.method : null }, setup.partner === "partner")}
            {skip({ partner: null, method: null })}
          </>
        )}
        {step === 1 && (
          <>
            {methods.map((method) => option(method, { method }, setup.method === method))}
            {skip({ method: null })}
          </>
        )}
        {step === 2 && (
          <>
            {INSPIRATIONS.map((inspiration) => option(INSPIRATION_LABELS[inspiration], { inspiration }, setup.inspiration === inspiration))}
            {skip({ inspiration: null })}
          </>
        )}
        {step >= 3 && (
          <>
            {[1, 2, 3, 4, 5].map((level) => {
              const label = (step === 3 ? energyLabels[level] : URGE_LABELS[level]) ?? "";
              return step === 3
                ? option(level + "　" + label, { energy: level }, setup.energy === level)
                : option(level + "　" + label, { urge: level }, setup.urge === level);
            })}
            {option("答えずに進む", step === 3 ? { energy: null } : { urge: null }, false)}
          </>
        )}
      </div>
      {step > 0 && <button type="button" className={"mt-4 " + secondaryButton} onClick={onBack}>戻る</button>}
    </section>
  );
}
