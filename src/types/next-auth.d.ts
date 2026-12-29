import { DefaultSession } from 'next-auth';

declare module 'next-auth' {
    interface Session {
        provider?: string;
        sessionId?: string; // Identifies this sign-in, so it can be kept when signing out other devices
        unavailable?: boolean; // The session couldn't be checked, so 'user' is missing (see 'getUnavailableSession' in auth.ts)
        user: {
            hasPassword?: boolean;
            pendingEmail?: string | null;
            isAdmin: boolean;
            bodyWeight?: number | null;
            bodyWeightAutoUpdate?: boolean;
            bio?: string | null;
            profilePublic?: boolean;
            profilePhotoPublic?: boolean;
            bioPublic?: boolean;
            bodyWeightPublic?: boolean;
            liftsPublic?: boolean;
            prefersKgs?: boolean;
        } & DefaultSession['user'];
    }
}

declare module 'next-auth/jwt' {
    interface JWT {
        provider?: string;
        sessionId?: string;
        signedInAt?: number; // Milliseconds
        unavailable?: boolean;
    }
}
