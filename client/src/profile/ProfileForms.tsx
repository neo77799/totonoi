import { useEffect, useId, useRef, useState } from "react";
import { Guide } from "../support/Guide";
import { field as inputStyle, primaryButton, secondaryButton } from "../support/model";
import { address, nicknameLength, nicknameLimit, profileOptions, profileQuestions, restQuestions, type ChoiceField, type Profile } from "./model";

const setupSteps = ["nickname", "shortcut", "tone", "checkIn"] as const;
const profileSteps = [...setupSteps, ...restQuestions] as const;
const profileGroups = [
  { title: "呼び方・声かけ", fields: ["nickname", "tone"] },
  { title: "ホーム・今日の相談", fields: ["shortcut", "checkIn"] },
  { title: "休憩・サポート", fields: restQuestions },
] as const;
const settingsLabels = {
  shortcut: "ホームの近道", tone: "声かけ", checkIn: "毎日の相談",
  rest: "休憩中の声かけ", pace: "ふだんのペース", otomo: "おともの提案",
};

const nicknameError = `${nicknameLimit}文字以内で入力してね。`;

function NicknameInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const inputId = useId();
  const messageId = useId();
  const tooLong = nicknameLength(value) > nicknameLimit;
  return (
    <div className="grid gap-1 text-sm font-bold">
      <label htmlFor={inputId}>ニックネーム</label>
      <input id={inputId} type="text" autoComplete="off" className={`${inputStyle} focus:outline-2 focus:outline-offset-0 focus:outline-[var(--accent-deep)]`}
        value={value} onChange={(event) => onChange(event.target.value)}
        aria-invalid={tooLong} aria-describedby={messageId} />
      <span id={messageId} className="block text-xs font-normal text-[var(--dim)]">
        {tooLong ? nicknameError : `${nicknameLimit}文字まで・任意`}
      </span>
    </div>
  );
}

export function ProfileSetup({ profile, onSave, onClose }: {
  profile: Profile;
  onSave: (changes: Partial<Profile>) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState(profile);
  const step = setupSteps[index];
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); };
  }, []);
  useEffect(() => { heading.current?.focus(); }, [index]);

  function choose(field: ChoiceField, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setIndex(index + 1);
  }

  function skip() {
    if (step) setDraft((previous) => ({ ...previous, [step]: profile[step] }));
    setIndex(index + 1);
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] bg-[var(--surface)] p-5 pb-safe text-[var(--text)] backdrop:bg-black/35 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-[28px]"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 ref={heading} id={titleId} tabIndex={-1} className="font-bold">ととまるの好み</h2>
        <button type="button" className={secondaryButton} onClick={onClose}>今はいい</button>
      </div>
      <Guide mood={step ? "normal" : "happy"}>
        <p className="break-all">{step === "nickname" ? "なんて呼んだらいい？" : step
          ? index === 1 ? address(draft, `来てくれてありがとう。 ${profileQuestions[step]}`) : profileQuestions[step]
          : "教えてくれてありがとう。ここから一緒にはじめよう。"}</p>
      </Guide>
      <div className="mt-4 grid gap-2">
        {step === "nickname" ? (
          <>
            <NicknameInput value={draft.nickname ?? ""} onChange={(nickname) => setDraft({ ...draft, nickname })} />
            <button type="button" className={primaryButton} disabled={nicknameLength(draft.nickname ?? "") > nicknameLimit}
              onClick={() => { setDraft({ ...draft, nickname: draft.nickname?.trim() }); setIndex(index + 1); }}>次へ</button>
          </>
        ) : step ? Object.entries(profileOptions[step]).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={draft[step] === value} className={secondaryButton}
            onClick={() => choose(step, value)}>{label}</button>
        )) : (
          <button type="button" className={primaryButton} onClick={() => onSave({
            nickname: draft.nickname, shortcut: draft.shortcut, tone: draft.tone, checkIn: draft.checkIn, introduced: true,
          })}>保存してはじめる</button>
        )}
        {step && <button type="button" className={secondaryButton} onClick={skip}>答えずに進む</button>}
        {index > 0 && <button type="button" className={secondaryButton} onClick={() => setIndex(index - 1)}>前の質問に戻る</button>}
      </div>
    </dialog>
  );
}

export function ProfileSettings({ profile, onChange, onSetup, onQuestions }: {
  profile: Profile;
  onChange: (changes: Partial<Profile>) => void;
  onSetup: () => void;
  onQuestions: () => void;
}) {
  const [nickname, setNickname] = useState(profile.nickname ?? "");
  return (
    <div className="grid gap-3">
      {profileSteps.some((step) => !profile[step]) && (
        <button type="button" className={primaryButton} onClick={onQuestions}>未回答の質問に答える</button>
      )}
      {profileGroups.map(({ title, fields }) => (
        <section key={title} className="grid gap-3 rounded-2xl border border-[var(--border)] p-3">
          <h3 className="font-bold">{title}</h3>
          {fields.map((choice) => choice === "nickname" ? (
            <div key={choice} className="grid gap-2">
              <NicknameInput value={nickname} onChange={setNickname} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={primaryButton}
                  disabled={nicknameLength(nickname) > nicknameLimit || nickname.trim() === (profile.nickname ?? "")}
                  onClick={() => { const value = nickname.trim(); setNickname(value); onChange({ nickname: value || undefined }); }}>ニックネームを保存</button>
                {profile.nickname && <button type="button" className={secondaryButton}
                  onClick={() => { setNickname(""); onChange({ nickname: undefined }); }}>ニックネームを削除</button>}
              </div>
            </div>
          ) : (
            <label key={choice} className="grid gap-1 text-sm font-bold">
              {settingsLabels[choice]}
              <select className={inputStyle} value={profile[choice] ?? ""}
                onChange={(event) => onChange({ [choice]: event.target.value || undefined })}>
                <option value="">未設定</option>
                {Object.entries(profileOptions[choice]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ))}
        </section>
      ))}
      <button type="button" className={secondaryButton} onClick={onSetup}>はじめの質問を開く</button>
    </div>
  );
}

export function UnansweredProfileQuestions({ profile, onAnswer, onDone }: {
  profile: Profile;
  onAnswer: (changes: Partial<Profile>) => void;
  onDone: () => void;
}) {
  const [steps] = useState(() => profileSteps.filter((step) => !profile[step]));
  const [index, setIndex] = useState(0);
  const [nickname, setNickname] = useState("");
  const question = useRef<HTMLParagraphElement>(null);
  const step = steps.slice(index).find((candidate) => !profile[candidate]);

  useEffect(() => { question.current?.focus(); }, [step]);

  function advance(changes?: Partial<Profile>) {
    if (!step) return;
    if (changes) onAnswer(changes);
    setIndex(steps.indexOf(step) + 1);
  }

  return (
    <div className="grid gap-3">
      <Guide mood={step ? "normal" : "happy"}>
        <p ref={question} tabIndex={-1} className="outline-none">
          {step === "nickname" ? "なんて呼んだらいい？" : step ? profileQuestions[step] : "教えてくれてありがとう。"}
        </p>
      </Guide>
      {step === "nickname" ? (
        <>
          <NicknameInput value={nickname} onChange={setNickname} />
          <button type="button" className={primaryButton} disabled={!nickname.trim() || nicknameLength(nickname) > nicknameLimit}
            onClick={() => advance({ nickname: nickname.trim() })}>次へ</button>
        </>
      ) : step ? Object.entries(profileOptions[step]).map(([value, label]) => (
        <button key={value} type="button" className={secondaryButton} onClick={() => advance({ [step]: value })}>{label}</button>
      )) : <button type="button" className={primaryButton} onClick={onDone}>ととまるの設定に戻る</button>}
      {step && <button type="button" className={secondaryButton} onClick={() => advance()}>スキップ</button>}
    </div>
  );
}
