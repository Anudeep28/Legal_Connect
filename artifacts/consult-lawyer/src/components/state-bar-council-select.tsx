import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { stateBarCouncils } from '@/data/state-bar-councils';

type StateBarCouncilSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
};

export function StateBarCouncilSelect({ value, onValueChange }: StateBarCouncilSelectProps) {
  const hasLegacyValue = value.length > 0 && !stateBarCouncils.includes(value as (typeof stateBarCouncils)[number]);

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        className="h-11 rounded-xl"
        aria-label="State Bar Council"
        data-testid="select-bar-council"
      >
        <SelectValue placeholder="Choose your State Bar Council" />
      </SelectTrigger>
      <SelectContent>
        {hasLegacyValue && (
          <SelectItem value={value}>Previously saved: {value}</SelectItem>
        )}
        {stateBarCouncils.map((council) => (
          <SelectItem key={council} value={council}>{council}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
