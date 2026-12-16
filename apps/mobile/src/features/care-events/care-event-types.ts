
import { CARE_EVENT_TYPES } from '@bubilo/shared';

export type CareEventType = (typeof CARE_EVENT_TYPES)[number];

export type CareEventRecord = {
  id: string;
  babyId: string;
  eventType: CareEventType;
  occurredAt: string;
  notes?: string;
  hasUrine?: boolean;
  hasStool?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateCareEventInput = {
  babyId: string;
  eventType: CareEventType;
  occurredAt: string;
  notes?: string;
  hasUrine?: boolean;
  hasStool?: boolean;
};

export type UpdateCareEventInput = {
  eventType?: CareEventType;
  occurredAt?: string;
  notes?: string;
  hasUrine?: boolean;
  hasStool?: boolean;
};
