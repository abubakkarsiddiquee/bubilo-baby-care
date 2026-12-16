
import type {
  CareEventRecord,
} from './care-event-types';

export type CareEventSummary = {
  totalEvents: number;
  vomitingCount: number;
  urinationCount: number;
  bowelMovementCount: number;
  diaperChangeCount: number;
};

export function calculateCareEventSummary(
  events: CareEventRecord[],
): CareEventSummary {
  return events.reduce<CareEventSummary>(
    (summary, event) => {
      summary.totalEvents += 1;

      switch (event.eventType) {
        case 'vomiting':
          summary.vomitingCount += 1;
          break;

        case 'urination':
          summary.urinationCount += 1;
          break;

        case 'bowel_movement':
          summary.bowelMovementCount += 1;
          break;

        case 'diaper_change':
          summary.diaperChangeCount += 1;

          if (event.hasUrine) {
            summary.urinationCount += 1;
          }

          if (event.hasStool) {
            summary.bowelMovementCount += 1;
          }
          break;
      }

      return summary;
    },
    {
      totalEvents: 0,
      vomitingCount: 0,
      urinationCount: 0,
      bowelMovementCount: 0,
      diaperChangeCount: 0,
    },
  );
}
