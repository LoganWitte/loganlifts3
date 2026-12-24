'use client';
import { SessionProvider } from 'next-auth/react';
import { ExerciseProvider } from '@/app/components/contextProviders/ExerciseProvider';
import { LiftProvider } from '@/app/components/contextProviders/LiftProvider';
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
                        <ProfileProvider>{children}</ProfileProvider>
                    </LiftProvider>
                </ExerciseProvider>
            </UnitProvider>
        </SessionProvider>
    );
}
