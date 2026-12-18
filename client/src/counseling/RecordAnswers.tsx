import { counselingMemoLimit } from "../../../server/src/counseling/selection";
import { field } from "../support/model";
import { selectionDetails } from "./content";
import { counselingAnswerLabel, counselingQuestions } from "./questions";
import type { CounselingDraft } from "./useCounseling";

export function RecordAnswers({ draft, onChange }: {
  draft: Pick<CounselingDraft, "answers" | "selections" | "memo">;
  onChange?: (patch: Partial<CounselingDraft>) => void;
}) {
  const { answers, selections, memo } = draft;
  const ratings = counselingQuestions.filter(({ key }) => onChange || answers[key] != null);
  const choices = selectionDetails(selections);
  const hasAnswers = ratings.length > 0 || choices.length > 0 || !!memo;

  if (!hasAnswers && !onChange) return <p className="text-sm text-[var(--dim)]">回答なし</p>;

  function changeChoice(id: string, value: string) {
    const next = { ...selections };
    if (value) next[id] = value;
    else delete next[id];
    onChange?.({ selections: next });
  }

  const content = (
    <>
      {ratings.map((question) => onChange ? (
        <label key={question.key} className="block text-sm font-bold">
          {question.label}
          <select className={"mt-1 " + field} value={answers[question.key] ?? ""}
            onChange={(event) => onChange({ answers: { ...answers, [question.key]: Number(event.target.value) || null } })}>
            <option value="">未回答</option>
            {question.labels.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
          </select>
        </label>
      ) : (
        <div key={question.key} className="grid gap-0.5">
          <dt className="text-[var(--dim)]">{question.label}</dt>
          <dd>{counselingAnswerLabel(question, answers[question.key])}</dd>
        </div>
      ))}
      {choices.map(({ id, question, choice }) => onChange && question.field !== "detail_topic" ? (
        <label key={id} className="block text-sm font-bold">
          {question.prompts[0]}
          <select className={"mt-1 " + field} value={choice.id} onChange={(event) => changeChoice(id, event.target.value)}>
            <option value="">未回答</option>
            {question.choices.filter(({ id }) => id !== "skip").map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      ) : (
        <div key={id} className="grid gap-0.5">
          <dt className="text-[var(--dim)]">{question.field === "detail_topic" ? "話題" : question.prompts[0]}</dt>
          <dd>{choice.label}</dd>
        </div>
      ))}
      {memo && !onChange && (
        <div className="grid gap-0.5">
          <dt className="text-[var(--dim)]">ひとこと</dt>
          <dd className="whitespace-pre-wrap break-words">{memo}</dd>
        </div>
      )}
    </>
  );

  return onChange ? <div className="grid gap-3">{content}</div> : <dl className="grid gap-2 text-sm">{content}</dl>;
}

export function CounselingMemo({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-bold">
      ひとこと <span className="font-normal text-[var(--dim)]">任意</span>
      <textarea className={"mt-1 min-h-24 " + field} rows={3} value={value} maxLength={counselingMemoLimit}
        onChange={(event) => onChange(event.target.value)} />
      <span className="mt-1 block text-xs font-normal text-[var(--dim)]">{value.length} / {counselingMemoLimit}</span>
    </label>
  );
}
