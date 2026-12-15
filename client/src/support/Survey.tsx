import type { Mood } from "../mascot/types";
import { Guide } from "./Guide";
import { card, secondaryButton, type Setup } from "./model";
import { questionFor, type Choice, type Preferences, type Step } from "./surveyFlow";

export function Survey({ step, setup, preferences, welcome, mood, onChoice, onBack, onClose, onReview }: {
  step: Step;
  setup: Setup;
  preferences: Preferences;
  welcome: string;
  mood: Mood;
  onChoice: (choice: Choice) => void;
  onBack?: () => void;
  onClose: () => void;
  onReview?: () => void;
}) {
  const { prompt, choices } = questionFor(step, setup, preferences);
  return (
    <section className={card} aria-label="ととのいサポートの相談">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-bold">ととのいサポート</h2>
        <button type="button" className={secondaryButton} onClick={onClose}>閉じる</button>
      </div>
      <Guide mood={mood}>
        {welcome && <p className="mb-1 text-[var(--dim)]">{welcome}</p>}
        <p className="font-bold">{prompt}</p>
      </Guide>
      <div className="mt-4 grid gap-2">
        {choices.map((choice) => (
          <button key={choice.label} type="button" aria-pressed={choice.selected}
            className={"w-full rounded-2xl px-4 py-3 text-left text-sm font-bold " + (choice.selected
              ? "bg-[var(--mint-soft)] ring-2 ring-[var(--mint)]"
              : "bg-[var(--surface-soft)]")}
            onClick={() => onChoice(choice)}>{choice.label}</button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {onBack && <button type="button" className={secondaryButton} onClick={onBack}>戻る</button>}
        {onReview && <button type="button" className={secondaryButton} onClick={onReview}>プランを確認する</button>}
      </div>
    </section>
  );
}
