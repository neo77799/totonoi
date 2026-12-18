import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { Mode } from "../records/types";
import { Guide } from "../support/Guide";
import { primaryButton, secondaryButton } from "../support/model";
import chatCatalog from "./chat-topics.json";
import { commonLine, type VoiceLine } from "./content";

type ChatAnswer = { id: string; label: string; reply: VoiceLine; follow: VoiceLine };
type ChatTopic = {
  theme: string;
  intro: VoiceLine;
  question: VoiceLine;
  ending: VoiceLine;
  answers: ChatAnswer[];
};
const chatTopics: readonly ChatTopic[] = Object.values(chatCatalog) as ChatTopic[];

export function chatTopicIndex(day: string, alternates = 0) {
  const dayNumber = Math.floor(Date.parse(day) / 86_400_000);
  return ((dayNumber * 37 + alternates) % chatTopics.length + chatTopics.length) % chatTopics.length;
}

type ChatStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
type ChatPosition = { day: string; alternate: number; step: ChatStep; answer?: ChatAnswer };
type ChatScreen =
  | { status: "checking" | "used" | "changed" | "error" | "closed" }
  | { status: "chat"; position: ChatPosition };

function afterCheck({ day, used }: { day: string; used: boolean }, previous?: ChatPosition): ChatScreen {
  if (used) return { status: "used" };
  if (previous && previous.day !== day) return { status: "changed" };
  return { status: "chat", position: previous ?? { day, alternate: 0, step: 1 } };
}

export function CounselingChat({ mode, visit, onClose }: { mode: Mode; visit: number; onClose: () => void }) {
  const [screen, setScreen] = useState<ChatScreen>({ status: "checking" });
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const retryPosition = useRef<ChatPosition | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    void api.getCounselingChat({ dataset: mode }).then(
      (result) => { if (active) setScreen(afterCheck(result)); },
      () => { if (active) setScreen({ status: "error" }); },
    );
    return () => { active = false; };
  }, [mode]);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [screen]);

  async function refresh(keepPosition: boolean) {
    setScreen({ status: "checking" });
    try {
      setScreen(afterCheck(await api.getCounselingChat({ dataset: mode }), keepPosition ? retryPosition.current : undefined));
      retryPosition.current = undefined;
    } catch {
      setScreen({ status: "error" });
    }
  }

  async function choose(position: ChatPosition, answer: ChatAnswer) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const { status } = await api.useCounselingChat({ dataset: mode, day: position.day });
      if (status === "started") setScreen({ status: "chat", position: { ...position, step: 5, answer } });
      else setScreen({ status });
    } catch {
      retryPosition.current = position;
      setScreen({ status: "error" });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const position = screen.status === "chat" ? screen.position : undefined;
  const topic = position ? chatTopics[chatTopicIndex(position.day, position.alternate)] : undefined;
  const step = position?.step;
  const answer = position?.answer;
  const lines: Record<string, VoiceLine | undefined> = {
    checking: undefined,
    used: commonLine("CH_DONE", visit),
    error: commonLine("CH_RETRY", visit),
    changed: commonLine("CH_DAYROLL", visit),
    closed: commonLine("CH_NOANSWER", visit),
  };
  const stepLines: Partial<Record<ChatStep, VoiceLine | undefined>> = {
    1: commonLine("CH_NEW", visit), 2: topic?.intro, 3: topic?.question, 4: topic?.question,
    5: answer?.reply, 7: answer?.follow, 8: topic?.ending, 9: commonLine("CH_CLOSE", visit),
  };
  const line = step ? stepLines[step] : lines[screen.status];
  const at = (step: ChatStep) => {
    if (position) setScreen({ status: "chat", position: { ...position, step } });
  };
  const next: Partial<Record<ChatStep, ChatStep>> = { 1: 2, 2: 3, 3: 4, 5: 6, 7: 8, 8: 9, 9: 10 };
  const nextStep = step ? next[step] : undefined;

  return (
    <div className="space-y-4">
      <h3 ref={heading} tabIndex={-1} className="font-bold outline-none">{topic?.theme ?? "ととまるとお話したい"}</h3>
      {line && <Guide mood={line.mood}>{line.text}</Guide>}
      {screen.status === "checking" && <p role="status">今日のお話を確認しています…</p>}
      {screen.status === "error" && <button type="button" className={primaryButton} onClick={() => void refresh(true)}>もう一度確認</button>}
      {screen.status === "changed" && <button type="button" className={primaryButton} onClick={() => void refresh(false)}>今日の話を開く</button>}
      {nextStep && <button type="button" className={primaryButton} onClick={() => at(nextStep)}>
        {step === 3 ? "答える" : "次へ"}
      </button>}
      {step === 4 && topic && position && (
        <div className="grid gap-2" role="group" aria-label={topic.question.text}>
          {topic.answers.map((answer) => (
            <button key={answer.id} type="button" disabled={busy} className={secondaryButton + " text-left"}
              onClick={() => void choose(position, answer)}>{answer.label}</button>
          ))}
        </div>
      )}
      {step === 6 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButton} onClick={() => at(7)}>もう少し聞く</button>
          <button type="button" className={secondaryButton} onClick={() => at(9)}>ここでおしまい</button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {position && position.step <= 4 && (
          <>
            <button type="button" disabled={busy} className={secondaryButton} onClick={() => {
              setScreen({ status: "chat", position: { day: position.day, alternate: position.alternate + 1, step: 2 } });
            }}>別の話題</button>
            <button type="button" disabled={busy} className={secondaryButton} onClick={() => setScreen({ status: "closed" })}>閉じる</button>
          </>
        )}
        {(!position || position.step >= 5) && (
          <button type="button" className={step === 10 ? primaryButton : secondaryButton} onClick={onClose}>
            相談メニューに戻る
          </button>
        )}
      </div>
    </div>
  );
}
