import { useCallback } from 'react';
import { usesCableRatio, usesMachine } from '@/lib/liftChecks';
import type { Category, Lift } from '@/lib/models';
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

// Returns a function which identifies the machine & ratio used for a lift. The same weight feels different on each, so lifts of an
// exercise are only compared (e.g. for PRs) if this is the same. Matches 'previousBest' in '/api/lifts/create'.
export function useMixKey() {
    const { machines } = useMachines();
    return useCallback(
        (category: Category, { machineId, cableRatio }: { machineId: string | null; cableRatio?: number | null }) => {
            // Lifts on a machine which was deleted count as having none
            const isDeleted = machines !== null && !machines.some((machine) => machine.id === machineId);
            return JSON.stringify([
                usesMachine(category) && !isDeleted ? machineId : null,
                usesCableRatio(category) ? cableRatio : null,
            ]);
        },
        [machines],
    );
}
