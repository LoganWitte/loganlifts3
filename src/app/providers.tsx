'use client';
import { SessionProvider } from 'next-auth/react';
import { ExerciseProvider } from '@/app/components/contextProviders/ExerciseProvider';
import { LiftProvider } from '@/app/components/contextProviders/LiftProvider';
import { MachineProvider } from '@/app/components/contextProviders/MachineProvider';
import { MyLiftsProvider } from '@/app/components/contextProviders/MyLiftsProvider';
import { ProfileProvider } from '@/app/components/contextProviders/ProfileProvider';
import { UnitProvider } from '@/app/components/contextProviders/UnitProvider';
import SessionRefresher from '@/app/components/SessionRefresher';

interface ProvidersProps {
    children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
    return (
        <SessionProvider refetchOnWindowFocus={false}>
            <SessionRefresher />
            <UnitProvider>
                <ExerciseProvider>
                    <LiftProvider>
                        <MyLiftsProvider>
                            <MachineProvider>
                                <ProfileProvider>{children}</ProfileProvider>
                            </MachineProvider>
                        </MyLiftsProvider>
                    </LiftProvider>
                </ExerciseProvider>
            </UnitProvider>
        </SessionProvider>
    );
}
