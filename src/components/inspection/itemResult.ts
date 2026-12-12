import type { InspectionLine } from '@/types/inspection';

export function itemResult(line: InspectionLine) {
  switch (line.outcome) {
    case 'AS_EXPECTED': return 'As expected';
    case 'UNCHECKED': return 'Unable to check';
    case 'DISCREPANCY': return `${line.baseline.quantity - (line.damaged ?? 0) - (line.missing ?? 0)} as expected · ${line.damaged} damaged · ${line.missing} missing`;
    default: return 'Awaiting check';
  }
}
