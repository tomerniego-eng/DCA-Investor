import {
  DCASchedule,
  DCALedgerEntry,
  DCAFrequency,
  ScheduleStepStatus,
  CycleStep,
} from "./storage";

const GRACE_PERIOD_DAYS = 7;

function getStepDay(schedule: DCASchedule): { dayOfMonth: number; dayOfWeek: number } {
  if (schedule.cycleSteps && schedule.cycleSteps.length > 0) {
    const idx = Math.min(schedule.currentCycleIndex || 0, schedule.cycleSteps.length - 1);
    const step = schedule.cycleSteps[idx];
    return {
      dayOfMonth: step.dayOfMonth ?? schedule.dayOfMonth,
      dayOfWeek: step.dayOfWeek ?? schedule.dayOfWeek,
    };
  }
  return { dayOfMonth: schedule.dayOfMonth, dayOfWeek: schedule.dayOfWeek };
}

function getDueDate(frequency: DCAFrequency, dayOfMonth: number, dayOfWeek: number, referenceDate: Date, createdAt?: string): Date {
  const now = new Date(referenceDate);
  now.setHours(0, 0, 0, 0);

  if (frequency === "daily") {
    return new Date(now);
  }

  if (frequency === "weekly") {
    const d = new Date(now);
    const currentDay = d.getDay();
    const diff = dayOfWeek - currentDay;
    d.setDate(d.getDate() + diff);
    if (d > now) {
      d.setDate(d.getDate() - 7);
    }
    return d;
  }

  if (frequency === "fortnightly") {
    const d = new Date(now);
    const currentDay = d.getDay();
    const diff = dayOfWeek - currentDay;
    d.setDate(d.getDate() + diff);
    if (d > now) {
      d.setDate(d.getDate() - 7);
    }
    if (createdAt) {
      const anchor = new Date(createdAt);
      anchor.setHours(0, 0, 0, 0);
      const weeksSinceAnchor = Math.floor((d.getTime() - anchor.getTime()) / (7 * 86400000));
      if (weeksSinceAnchor % 2 !== 0) {
        d.setDate(d.getDate() - 7);
      }
    }
    return d;
  }

  const d = new Date(now.getFullYear(), now.getMonth(), dayOfMonth);
  d.setHours(0, 0, 0, 0);
  if (d > now) {
    if (frequency === "monthly") {
      d.setMonth(d.getMonth() - 1);
    } else if (frequency === "quarterly") {
      d.setMonth(d.getMonth() - 3);
    } else if (frequency === "biyearly") {
      d.setMonth(d.getMonth() - 6);
    } else if (frequency === "annually") {
      d.setFullYear(d.getFullYear() - 1);
    }
  }
  return d;
}

function getPreviousDueDate(frequency: DCAFrequency, dayOfMonth: number, dayOfWeek: number, currentDue: Date): Date {
  const prev = new Date(currentDue);
  switch (frequency) {
    case "daily":
      prev.setDate(prev.getDate() - 1);
      break;
    case "weekly":
      prev.setDate(prev.getDate() - 7);
      break;
    case "fortnightly":
      prev.setDate(prev.getDate() - 14);
      break;
    case "monthly":
      prev.setMonth(prev.getMonth() - 1);
      break;
    case "quarterly":
      prev.setMonth(prev.getMonth() - 3);
      break;
    case "biyearly":
      prev.setMonth(prev.getMonth() - 6);
      break;
    case "annually":
      prev.setFullYear(prev.getFullYear() - 1);
      break;
  }
  return prev;
}

export interface ScheduleStatusResult {
  status: ScheduleStepStatus;
  dueDate: Date;
  daysOverdue: number;
  graceRemaining: number;
  currentStep: CycleStep | null;
  currentStepIndex: number;
}

export function getScheduleStatus(
  schedule: DCASchedule,
  ledger: DCALedgerEntry[],
  now: Date = new Date()
): ScheduleStatusResult {
  if (!schedule.active) {
    return {
      status: "pending",
      dueDate: now,
      daysOverdue: 0,
      graceRemaining: GRACE_PERIOD_DAYS,
      currentStep: null,
      currentStepIndex: 0,
    };
  }

  const { dayOfMonth, dayOfWeek } = getStepDay(schedule);
  const currentStepIndex = schedule.currentCycleIndex || 0;
  const currentStep = schedule.cycleSteps && schedule.cycleSteps.length > 0
    ? schedule.cycleSteps[Math.min(currentStepIndex, schedule.cycleSteps.length - 1)]
    : null;

  const dueDate = getDueDate(schedule.frequency, dayOfMonth, dayOfWeek, now, schedule.createdAt);

  const scheduleLedger = ledger.filter((l) => l.scheduleId === schedule.id);

  const dueDateStart = new Date(dueDate);
  dueDateStart.setHours(0, 0, 0, 0);

  const hasLogForCurrentPeriod = scheduleLedger.some((entry) => {
    const entryDate = new Date(entry.date);
    entryDate.setHours(0, 0, 0, 0);
    return entryDate >= dueDateStart;
  });

  if (hasLogForCurrentPeriod) {
    return {
      status: "completed",
      dueDate,
      daysOverdue: 0,
      graceRemaining: GRACE_PERIOD_DAYS,
      currentStep,
      currentStepIndex,
    };
  }

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const daysDiff = Math.floor((todayStart.getTime() - dueDateStart.getTime()) / (1000 * 60 * 60 * 24));

  if (daysDiff < 0) {
    return {
      status: "pending",
      dueDate,
      daysOverdue: 0,
      graceRemaining: GRACE_PERIOD_DAYS,
      currentStep,
      currentStepIndex,
    };
  }

  if (daysDiff === 0) {
    return {
      status: "due_today",
      dueDate,
      daysOverdue: 0,
      graceRemaining: GRACE_PERIOD_DAYS,
      currentStep,
      currentStepIndex,
    };
  }

  if (daysDiff <= GRACE_PERIOD_DAYS) {
    return {
      status: "grace_period",
      dueDate,
      daysOverdue: daysDiff,
      graceRemaining: GRACE_PERIOD_DAYS - daysDiff,
      currentStep,
      currentStepIndex,
    };
  }

  return {
    status: "failed",
    dueDate,
    daysOverdue: daysDiff,
    graceRemaining: 0,
    currentStep,
    currentStepIndex,
  };
}

export function checkAndHandleExpiredGracePeriods(
  schedules: DCASchedule[],
  ledger: DCALedgerEntry[],
  now: Date = new Date()
): {
  updatedSchedules: DCASchedule[];
  failedScheduleIds: string[];
  hasChanges: boolean;
} {
  let hasChanges = false;
  const failedScheduleIds: string[] = [];
  const updatedSchedules = schedules.map((schedule) => {
    if (!schedule.active) return schedule;

    const status = getScheduleStatus(schedule, ledger, now);
    if (status.status === "failed") {
      failedScheduleIds.push(schedule.id);
      hasChanges = true;
      if (schedule.cycleSteps && schedule.cycleSteps.length > 0) {
        const nextIndex = ((schedule.currentCycleIndex || 0) + 1) % schedule.cycleSteps.length;
        return { ...schedule, currentCycleIndex: nextIndex };
      }
      return schedule;
    }
    return schedule;
  });

  return { updatedSchedules, failedScheduleIds, hasChanges };
}

export const GRACE_DAYS = GRACE_PERIOD_DAYS;
