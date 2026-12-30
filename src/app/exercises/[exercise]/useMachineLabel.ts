import { useCallback } from 'react';
import type { Lift } from '@/lib/models';
import { useMachines } from '@/app/components/contextProviders/MachineProvider';

// Returns a function which describes the machine & ratio used for a lift, e.g. "Hoist, 2:1". null if it has neither.
export function useMachineLabel() {
    const { machines } = useMachines();
    return useCallback(
        ({ machineId, cableRatio }: Pick<Lift, 'machineId' | 'cableRatio'>): string | null => {
            const name = machines?.find((machine) => machine.id === machineId)?.name;
            const parts = [name, cableRatio !== null ? `${cableRatio}:1` : undefined];
            return parts.filter((part) => part !== undefined).join(', ') || null;
        },
        [machines],
    );
}
