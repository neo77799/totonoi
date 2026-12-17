import { z } from "@hatch/space-sdk";
import { TEST_PRESET_IDS } from "./presets";

export const testPresetField = z.enum(TEST_PRESET_IDS);
