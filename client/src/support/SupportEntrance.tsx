import { Guide } from "./Guide";
import type { Dialogue } from "./dialogue";

export function SupportEntrance({ holdStatus, supportStatus, greeting, notice, onHold, onSupport, onCounseling, onShops }: {
  holdStatus: string;
  supportStatus: string;
  greeting?: Dialogue;
  notice?: Dialogue;
  onHold: () => void;
  onSupport: () => void;
  onCounseling: () => void;
  onShops: () => void;
}) {
  return (
    <section aria-labelledby="support-entrance-title">
      <h1 id="support-entrance-title" className="mb-4 text-xl font-bold">おたのしみ</h1>
      <Guide mood={(notice?.text ? notice : greeting)?.mood ?? "happy"}>
        {notice?.text ? <p>{notice.text}</p> : (
          <>
            <p className="font-bold">今日はどうする？</p>
            {greeting && <p>{greeting.text.replaceAll("今日はどうする？", "").trim()}</p>}
          </>
        )}
      </Guide>
      <div className="support-entrance-grid mt-4 grid gap-3">
        <button type="button" className="support-entry support-entry--hold" onClick={onHold}>
          <span className="support-entry-art" aria-hidden="true"><i /><i /><i /></span>
          <span className="relative block text-base font-bold">おあずけ</span>
          <span className="relative mt-1 block text-xs leading-relaxed">{holdStatus}</span>
          <span className="support-entry-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" className="support-entry support-entry--plan" onClick={onSupport}>
          <span className="support-entry-art" aria-hidden="true"><i /><i /><i /></span>
          <span className="relative block text-base font-bold">ととのいサポート</span>
          <span className="relative mt-1 block text-xs leading-relaxed">{supportStatus}</span>
          <span className="support-entry-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" className="support-entry support-entry--counseling" onClick={onCounseling}>
          <span className="support-entry-art" aria-hidden="true"><i /><i /><i /></span>
          <span className="relative block text-base font-bold">ととまるカウンセリング</span>
          <span className="relative mt-1 block text-xs leading-relaxed">気になることを相談する・お話する</span>
          <span className="support-entry-arrow" aria-hidden="true">›</span>
        </button>
        <button type="button" className="support-entry support-entry--plan" onClick={onShops}>
          <span className="relative block text-base font-bold">おみせ帳</span>
          <span className="relative mt-1 block text-xs leading-relaxed">おみせ・おもてなし係・コース</span>
          <span className="support-entry-arrow" aria-hidden="true">›</span>
        </button>
      </div>
    </section>
  );
}
