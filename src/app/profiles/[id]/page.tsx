import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import ProfileContent from "./ProfileContent";

// Uses the username as the title. Only public profiles are named, so a private profile's existence isn't revealed.
export async function generateMetadata({ params }: PageProps<'/profiles/[id]'>): Promise<Metadata> {
    const { id } = await params;
    try {
        const user = await prisma.user.findFirst({
            where: { id, profilePublic: true },
            select: { name: true },
        });
        return { title: user?.name ?? "Profile" };
    }
    catch {
        // The page itself displays an error if the server has a problem
        return { title: "Profile" };
    }
}

// 'ProfileContent' uses 'useSearchParams', so it must be wrapped in Suspense
export default function ProfilePage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center text-center p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160 sm:w-[60vw]">
                <div className="flex flex-row justify-center text-lg mx-4 mb-2">
                    Loading...
                </div>
            </div>
        }>
            <ProfileContent />
        </Suspense>
    );
}