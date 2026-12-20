import type { ActionsModule } from "@hatch/space-sdk";
import { counselingActions } from "./counseling/actions";
import { counselingChatActions } from "./counseling/chat";
import { dailyActions } from "./daily/actions";
import { deploymentActions } from "./deployment";
import { graphSettingsActions } from "./graph-settings";
import { otomoActions } from "./otomo-settings";
import { recordActions } from "./records/actions";
import { recordListActions } from "./records/list";
import { shopActions } from "./shop/actions";
import { supportActions } from "./support/actions";
import { testDataActions } from "./test-data/actions";
import { urgeActions } from "./urges/actions";
import { weightActions } from "./weights";
import { weeklyReviewActions } from "./weekly-review/actions";

export const Actions = {
  ...deploymentActions,
  ...graphSettingsActions,
  ...counselingActions,
  ...counselingChatActions,
  ...dailyActions,
  ...supportActions,
  ...shopActions,
  ...otomoActions,
  ...recordListActions,
  ...testDataActions,
  ...recordActions,
  ...weightActions,
  ...urgeActions,
  ...weeklyReviewActions,
} satisfies ActionsModule;
