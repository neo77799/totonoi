import type { Mood } from "./types";
import totomaruNormal from "../assets/totomaru-normal.webp";
import totomaruHappy from "../assets/totomaru-happy.webp";
import totomaruSleepy from "../assets/totomaru-sleepy.webp";
import totomaruShy from "../assets/totomaru-shy.webp";
import totomaruSmirk from "../assets/totomaru-smirk.webp";
import totomaruFlustered from "../assets/totomaru-flustered.webp";

/* マスコット画像：状態（mood）で表情が切り替わる。白背景なので角丸カードとして見せる */
const TOTOMARU_IMAGES: Record<Mood, { src: string; alt: string }> = {
  normal: { src: totomaruNormal, alt: "ととまる（紫ロングヘアにピンク十字のナースキャップ、ジト目でこちらを見ている）" },
  happy: { src: totomaruHappy, alt: "ととまる（にっこり笑って手を振っている）" },
  sleepy: { src: totomaruSleepy, alt: "ととまる（眠そうにあくびをしている）" },
  shy: { src: totomaruShy, alt: "ととまる（照れてあたふたしている）" },
  smirk: { src: totomaruSmirk, alt: "ととまる（片方の口角を上げてにやりと笑っている）" },
  flustered: { src: totomaruFlustered, alt: "ととまる（目を丸くして、こめかみに汗を浮かべている）" },
};

export function Totomaru({ mood }: { mood: Mood }) {
  return (
    <div className="totomaru-bob relative h-full w-full overflow-hidden rounded-[28px] bg-[#fffafc] shadow-sm ring-1 ring-[var(--border)] dark:bg-[#f3e7ee]">
      {(Object.keys(TOTOMARU_IMAGES) as Mood[]).map((m) => (
        <img
          key={m}
          src={TOTOMARU_IMAGES[m].src}
          alt={m === mood ? TOTOMARU_IMAGES[m].alt : ""}
          aria-hidden={m !== mood}
          draggable={false}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 dark:brightness-[0.93] dark:saturate-[0.92] ${
            m === mood ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
    </div>
  );
}
