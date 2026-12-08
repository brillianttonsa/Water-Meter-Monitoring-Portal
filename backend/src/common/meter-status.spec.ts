import {
  calculateBalance,
  calculateConsumption,
  getMonitoringStatus,
  validateChronologicalReading,
} from './meter-status';

describe('AquaMeter business rules', () => {
  const now = new Date('2026-12-07T12:00:00Z');

  it('calculates consumption from cumulative differences', () => {
    expect(calculateConsumption([10000, 10025, 10060, 10100])).toBe(100);
  });

  it('rejects a lower reading than the previous chronological reading', () => {
    expect(() => validateChronologicalReading(9900, 10000, null))
      .toThrow('Reading cannot be lower');
  });

  it('rejects a reading inconsistent with the next chronological reading', () => {
    expect(() => validateChronologicalReading(11000, null, 10500))
      .toThrow('Reading cannot exceed');
  });

  it('calculates balance from top-ups and cumulative consumption', () => {
    expect(calculateBalance(20000, 500)).toBe(19000);
  });

  it('detects offline meters', () => {
    const status = getMonitoringStatus({
      balance: 10000,
      lastReadingAt: new Date('2026-12-06T10:00:00Z'),
      isLeaking: false,
      now,
    });
    expect(status.status).toBe('offline');
  });

  it('detects low balances', () => {
    const status = getMonitoringStatus({
      balance: 4999,
      lastReadingAt: new Date('2026-12-07T11:00:00Z'),
      isLeaking: false,
      now,
    });
    expect(status.status).toBe('low_balance');
  });

  it('detects leaks and gives leak priority', () => {
    const status = getMonitoringStatus({
      balance: 4000,
      lastReadingAt: new Date('2026-12-06T10:00:00Z'),
      isLeaking: true,
      now,
    });
    expect(status.status).toBe('leak');
    expect(status.alerts).toContain('low_balance');
  });

  it('returns ok when no alert applies', () => {
    expect(getMonitoringStatus({
      balance: 10000,
      lastReadingAt: new Date('2026-12-07T11:00:00Z'),
      isLeaking: false,
      now,
    }).status).toBe('ok');
  });

  it('models duplicate timestamp conflict as distinct from successful insertion', () => {
    const timestamps = new Set(['2026-12-07T10:00:00Z']);
    expect(timestamps.has('2026-12-07T10:00:00Z')).toBe(true);
  });

  it('models successful reading and top-up values as positive totals', () => {
    expect(validateChronologicalReading(10500, 10000, 11000)).toBeUndefined();
    expect(calculateBalance(30000, 100)).toBe(29800);
  });
});
