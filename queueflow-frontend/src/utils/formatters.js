/**
 * Returns a clean "address, city" string without duplicating the city name
 * when the address already contains or ends with it.
 */
export function formatAddress(address, city) {
  const cleanAddr = (address || '').trim().replace(/,\s*$/, '');
  const cleanCity = (city || '').trim();
  const dedupeSegments = (value) => {
    const parts = value
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    return parts.filter(
      (part, idx) => idx === 0 || part.toLowerCase() !== parts[idx - 1].toLowerCase()
    ).join(', ');
  };

  if (!cleanAddr) return cleanCity;
  if (!cleanCity) return dedupeSegments(cleanAddr);

  const dedupedAddr = dedupeSegments(cleanAddr);
  if (dedupedAddr.toLowerCase().includes(cleanCity.toLowerCase())) {
    return dedupedAddr;
  }
  return `${dedupedAddr}, ${cleanCity}`;
}

/**
 * Formats an HH:mm or HH:mm:ss string into 12-hour AM/PM format (e.g. "03:50 PM").
 */
export function formatTime12Hour(timeStr) {
  if (!timeStr) return '';
  const parts = String(timeStr).trim().split(':');
  if (parts.length < 2) return timeStr;
  const hour24 = Number.parseInt(parts[0], 10);
  const minutes = parts[1].slice(0, 2);
  if (Number.isNaN(hour24)) return timeStr;

  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${minutes} ${period}`;
}

/**
 * Formats a start/end time pair as "03:50 PM - 04:10 PM".
 */
export function formatTimeRange(startTime, endTime) {
  if (!startTime && !endTime) return '';
  if (!endTime) return formatTime12Hour(startTime);
  if (!startTime) return formatTime12Hour(endTime);
  return `${formatTime12Hour(startTime)} - ${formatTime12Hour(endTime)}`;
}
