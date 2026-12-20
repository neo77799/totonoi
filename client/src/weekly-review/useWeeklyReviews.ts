import { skipToken, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api, type ApiResponse } from "../api";
import type { Mode } from "../records/types";

export type WeeklyReview = ApiResponse<typeof api, "listWeeklyReviews">["reviews"][number];
export type StructuredReview = NonNullable<WeeklyReview["structured"]>;
export type WeeklyReviewSection = StructuredReview["sections"][number];
export type WeeklyReviewChartData = StructuredReview["charts"][number];
export const weeklyReviewsQueryKey = (mode: Mode) => ["weeklyReviews", mode] as const;

export function useWeeklyReviews(dataset: Mode) {
  return useInfiniteQuery({
    queryKey: weeklyReviewsQueryKey(dataset),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api.listWeeklyReviews({ dataset, beforeWeekStart: pageParam ?? undefined, limit: 6 }),
    getNextPageParam: (page) => page.nextBeforeWeekStart ?? undefined,
  });
}

export function useWeeklyReview(dataset: Mode, weekStart: string | undefined) {
  return useQuery({
    queryKey: [...weeklyReviewsQueryKey(dataset), "week", weekStart],
    queryFn: weekStart ? () => api.getWeeklyReview({ dataset, weekStart }) : skipToken,
  });
}
