export type MonitoringStatus = 'ok' | 'low_balance' | 'offline' | 'leak';

export function calculateBalance(topups: number, consumptionLitres: number): number {
  return topups - consumptionLitres * 2;
}

export function calculateConsumption(cumulativeReadings: number[]): number {
  if (cumulativeReadings.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < cumulativeReadings.length; i++) {
    total += Math.max(cumulativeReadings[i] - cumulativeReadings[i - 1], 0);
  }
  return total;
}

export function getMonitoringStatus(params: {
  balance: number;
  lastReadingAt: Date | null;
  isLeaking: boolean;
  now?: Date;
}): { status: MonitoringStatus; alerts: MonitoringStatus[] } {
  const alerts: MonitoringStatus[] = [];
  const now = params.now ?? new Date();
  const offline = !params.lastReadingAt
    || now.getTime() - params.lastReadingAt.getTime() > 24 * 60 * 60 * 1000;
  if (offline) alerts.push('offline');
  if (params.balance < 5000) alerts.push('low_balance');
  if (params.isLeaking) alerts.push('leak');

  if (alerts.length === 0) return { status: 'ok', alerts };
  const priority: MonitoringStatus[] = ['leak', 'offline', 'low_balance'];
  return { status: priority.find((status) => alerts.includes(status))!, alerts };
}

export function validateChronologicalReading(
  newValue: number,
  previousValue: number | null,
  nextValue: number | null,
): void {
  if (!Number.isFinite(newValue) || newValue < 0) {
    throw new Error('Reading value must be a non-negative finite number');
  }
  if (previousValue !== null && newValue < previousValue) {
    throw new Error('Reading cannot be lower than the previous chronological reading');
  }
  if (nextValue !== null && newValue > nextValue) {
    throw new Error('Reading cannot exceed the next chronological reading');
  }
}
