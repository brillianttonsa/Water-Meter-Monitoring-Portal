export function getAppTimezone(): string {
  const timezone = process.env.APP_TIMEZONE ?? 'Africa/Dar_es_Salaam';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    throw new Error('APP_TIMEZONE must be a valid IANA timezone');
  }
  return timezone;
}
