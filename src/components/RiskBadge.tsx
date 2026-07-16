import type { RiskBand } from '../types';
import { Badge } from './ui/badge';
import { BAND_VARIANT } from '../ui';

export function RiskBadge({ band }: { band: RiskBand }) {
  return <Badge variant={BAND_VARIANT[band]}>{band}</Badge>;
}
