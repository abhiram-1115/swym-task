import type { RiskBand } from '../types';
import { BAND_STYLES } from '../ui';

export function RiskBadge({ band }: { band: RiskBand }) {
  const s = BAND_STYLES[band];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {band}
    </span>
  );
}
