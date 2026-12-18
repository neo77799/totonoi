import { defineAction, z } from "@hatch/space-sdk";
import { dataset, type Dataset } from "./action-fields";

const allowedDataset: Dataset = typeof process !== "undefined" && process.env.TOTONOI_DEPLOYMENT === "verification"
  ? "test"
  : "prod";

export function requireDataset(requested: Dataset) {
  if (requested !== allowedDataset) {
    throw new Error("このスペースでは、指定されたデータ区分を使えません。");
  }
}

export const deploymentActions = {
  getAppCapabilities: defineAction({
    description: "このスペースで利用できるデータ区分を取得します。",
    request: z.object({}),
    response: z.object({ dataset }),
    async handler() {
      return { dataset: allowedDataset };
    },
  }),
};
