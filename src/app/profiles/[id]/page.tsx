import type { Metadata } from 'next';
import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import { getPublicUserWhere } from '@/lib/profileServer';
import ProfileContent from './ProfileContent';

// Search engines are asked not to list profiles, as making one public is meant for sharing it here.
// Uses the username as the title. Only public profiles are named, so a private profile's existence isn't revealed.
export async function generateMetadata({ params }: PageProps<'/profiles/[id]'>): Promise<Metadata> {
    const { id } = await params;
    try {
        const user = await prisma.user.findFirst({
            where: { id, ...getPublicUserWhere() },
            select: { name: true },
        });
        return { title: user?.name ?? 'Profile', robots: { index: false } };
    } catch {
        // The page itself displays an error if the server has a problem
        return { title: 'Profile', robots: { index: false } };
    }
}

// 'ProfileContent' uses 'useSearchParams', so it must be wrapped in Suspense
export default function ProfilePage() {
    return (
        <Suspense
            fallback={
                <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
                    <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
                </div>
            }
        >
            <ProfileContent />
        </Suspense>
    );
}
