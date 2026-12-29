'use client';
import { SessionProvider } from 'next-auth/react';
import { ExerciseProvider } from '@/app/components/contextProviders/ExerciseProvider';
import { LiftProvider } from '@/app/components/contextProviders/LiftProvider';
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
                            <ProfileProvider>{children}</ProfileProvider>
                        </MyLiftsProvider>
                    </LiftProvider>
                </ExerciseProvider>
            </UnitProvider>
        </SessionProvider>
    );
}
