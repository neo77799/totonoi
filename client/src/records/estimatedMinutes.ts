export const invalidEstimatedMinutesMessage = "時間の目安は、1分以上の整数を入力してください。";

export function parseEstimatedMinutes(input: string): number | null {
  const digits = input.normalize("NFKC").trim();
  if (digits === "") return null;

  const minutes = Number(digits);
  if (!/^\d+$/.test(digits) || !Number.isSafeInteger(minutes) || minutes < 1) {
    throw new Error(invalidEstimatedMinutesMessage);
  }
  return minutes;
}
