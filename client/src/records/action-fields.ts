import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";

export const FIELDS = actionFields<typeof Actions>();
