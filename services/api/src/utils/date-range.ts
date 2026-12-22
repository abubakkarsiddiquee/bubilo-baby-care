
/**
 * Converts a local calendar date in an IANA timezone
 * into its corresponding UTC start and end boundaries.
 *
 * The end boundary is exclusive.
 */
export function getDateRange(
  date: string,
  timeZone: string,
): {
  startDate: Date;
  endDate: Date;
} | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!dateMatch) {
    return null;
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  const requestedDate = new Date(
    Date.UTC(year, month - 1, day),
  );

  // Validate calendar date.
  if (requestedDate.toISOString().slice(0, 10) !== date) {
    return null;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });

    function getUtcTimeForLocalMidnight(utcDate: Date): Date {
      let candidate = utcDate.getTime();

      for (let i = 0; i < 4; i += 1) {
        const parts = formatter.formatToParts(
          new Date(candidate),
        );

        const values = Object.fromEntries(
          parts.map((part) => [part.type, part.value]),
        );

        const representedAsUtc = Date.UTC(
          Number(values.year),
          Number(values.month) - 1,
          Number(values.day),
          Number(values.hour),
          Number(values.minute),
          Number(values.second),
        );

        candidate += utcDate.getTime() - representedAsUtc;
      }

      return new Date(candidate);
    }

    // Calculate the next calendar day's midnight.
    const nextDate = new Date(
      Date.UTC(year, month - 1, day + 1),
    );

    return {
      startDate: getUtcTimeForLocalMidnight(requestedDate),
      endDate: getUtcTimeForLocalMidnight(nextDate),
    };
  } catch {
    // Invalid IANA timezone or date conversion error.
    return null;
  }
}
