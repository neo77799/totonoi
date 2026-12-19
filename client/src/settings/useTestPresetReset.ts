import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TestPresetId } from "../../../server/src/test-data/presets";
import { api } from "../api";
import { counselingQueryKey } from "../counseling/useCounseling";
import { dailyCheckInQueryKey } from "../daily/useDailyCheckIn";
import { shopBookQueryKey } from "../shop/ShopBookProvider";
import { otomoQueryKey } from "../otomo/OtomoProvider";
import { weeklyReviewsQueryKey } from "../weekly-review/useWeeklyReviews";

export function useTestPresetReset(invalidate: () => Promise<void>, onReset: (preset: TestPresetId) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (preset: TestPresetId) => api.resetTestData({ preset }),
    onSuccess: async (_response, preset) => {
      await Promise.all([
        invalidate(),
        queryClient.invalidateQueries({ queryKey: counselingQueryKey("test") }),
        queryClient.invalidateQueries({ queryKey: dailyCheckInQueryKey("test") }),
        queryClient.invalidateQueries({ queryKey: otomoQueryKey("test") }),
        queryClient.invalidateQueries({ queryKey: shopBookQueryKey("test") }),
        queryClient.resetQueries({ queryKey: weeklyReviewsQueryKey("test") }),
      ]);
      onReset(preset);
    },
  });
}
