import { useSearchParams } from 'react-router';
import { SelectOne } from '../../common';

export type ServiceAreaType = 'walk' | 'bike';

const serviceAreaOptions: { value: ServiceAreaType; label: string }[] = [
  { value: 'walk', label: 'Walk service area' },
  { value: 'bike', label: 'Bike service area' },
];

/**
 * The service area (walk or bike) on which future route statistics are based.
 * Defaults to the walk service area.
 */
export function useServiceAreaState() {
  const [searchParams, setSearchParams] = useSearchParams();

  const serviceArea: ServiceAreaType = searchParams.get('serviceArea') === 'bike' ? 'bike' : 'walk';

  const setServiceArea = (value: ServiceAreaType) => {
    if (value === 'walk') {
      searchParams.delete('serviceArea');
    } else {
      searchParams.set('serviceArea', value);
    }
    setSearchParams(searchParams, { replace: true });
  };

  return [serviceArea, setServiceArea] as const;
}

interface SelectServiceAreaProps {
  label?: string;
}

export function SelectServiceArea({ label }: SelectServiceAreaProps) {
  const [serviceArea, setServiceArea] = useServiceAreaState();

  return (
    <label>
      {label ?? 'Service area'}
      <SelectOne
        options={serviceAreaOptions}
        value={serviceArea}
        onChange={(value) => setServiceArea(value as ServiceAreaType)}
      />
    </label>
  );
}
