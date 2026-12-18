import { Guide } from "../support/Guide";
import { pickDialogue } from "../support/dialogue";
import { formatSupportDate, secondaryButton } from "../support/model";
import { useState } from "react";
import type { HoldOutcome } from "./useHoldOutcome";

export function HoldOutcomeCard({ outcome, onDismiss }: { outcome: HoldOutcome; onDismiss: () => void }) {
  const achieved = outcome.result === "achieved";
  const [line] = useState(() => pickDialogue(achieved ? "holdAchieved" : "holdFailed"));
  return (
    <section aria-labelledby="hold-outcome-title"
      className={`pop-in relative my-3 border px-4 py-3 ${achieved ? "paper-panel border-[var(--mint-deep)] bg-[var(--mint-soft)]" : "rounded-2xl border-[var(--hold-line-past)] bg-[var(--hold-panel)]"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="hold-outcome-title" className="text-base font-bold">
            {achieved && <span className="mr-1.5 text-[var(--mint-deep)]" aria-hidden="true">✦</span>}
            {achieved ? "おあずけ達成" : "おあずけ終了（失敗）"}
          </h2>
          <p className="text-xs text-[var(--dim)]">{formatSupportDate(outcome.at)}</p>
        </div>
        <button type="button" className={secondaryButton} onClick={onDismiss}>結果を閉じる</button>
      </div>
      <Guide mood={achieved ? "happy" : line?.mood ?? "normal"}>
        {line?.text ?? (achieved ? "予定の時間まで過ごせたね。" : "今回はここまで。記録は残せたね。")}
      </Guide>
    </section>
  );
}
