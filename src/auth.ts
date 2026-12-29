import NextAuth, { CredentialsSignin, type NextAuthConfig, type Session } from 'next-auth';
import Google, { type GoogleProfile } from 'next-auth/providers/google';
import GitHub from 'next-auth/providers/github';
import Credentials from 'next-auth/providers/credentials';
import Resend from 'next-auth/providers/resend';
import type { Adapter } from 'next-auth/adapters';
import { PrismaAdapter } from '@auth/prisma-adapter';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { sendVerificationRequestCustom } from './lib/sendMagicLink';
import { checkUsername } from './lib/credentialChecks';
import { MAX_USERNAME_LENGTH } from './lib/constants';
import { deleteExpiredAccounts, findUserByEmail, isUniqueError } from './lib/accountServer';
import { countPasswordAttempt, forgetPasswordAttempt } from './lib/passwordAttemptsServer';
import { uploadProfilePhoto } from './lib/profilePhotoServer';
import { getGitHubProfile } from './lib/verifiedEmail';

class EmailNotVerifiedError extends CredentialsSignin {
    code = 'email_not_verified';
}

class AccountExpiredError extends CredentialsSignin {
    code = 'account_expired';
}

class TooManyPasswordsError extends CredentialsSignin {
    code = 'too_many_passwords';
}

function isOAuthImageUrl(url: string): boolean {
    if (!url) return false;
    return url.includes('googleusercontent.com') || url.includes('githubusercontent.com');
}

async function validateAndUploadOAuthImage(imageUrl: string): Promise<string | null> {
    try {
        const response = await fetch(imageUrl);
        if (!response.ok) return null;

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.startsWith('image/')) return null;

        const contentLength = response.headers.get('content-length');
        const MAX_FILE_SIZE = 5 * 1024 * 1024;
        if (contentLength && parseInt(contentLength) > MAX_FILE_SIZE) return null;

        const buffer = await response.arrayBuffer();

        return await uploadProfilePhoto(Buffer.from(buffer));
    } catch {
        // If image upload fails, continue with user creation
        return null;
    }
}

// Adds a number to the end of a username if it's taken, shortening it if needed to stay within the length limit
async function getUniqueName(baseName: string): Promise<string> {
    let name = baseName;
    let counter = 1;

    while (await prisma.user.findFirst({ where: { name } })) {
        name = `${baseName.slice(0, MAX_USERNAME_LENGTH - String(counter).length)}${counter}`;
        counter++;
    }

    return name;
}

// Returned in place of the session when it can't be checked, as the database can't be reached. Has no user, so nothing
// treats it as signed in, but the session cookie is kept (Auth.js deletes it if a callback throws an error).
// 'user' must be present, as 'auth()' would otherwise fill it in from the token.
function getUnavailableSession(expires: string): Session {
    return { expires, unavailable: true, user: undefined } as unknown as Session;
}

// Loaded from the database each time a session is checked, so changes apply to every device immediately
const SESSION_USER_SELECT = {
    sessionsValidFrom: true,
    keptSessionId: true,
    password: true,
    name: true,
    image: true,
    email: true,
    pendingEmail: true,
    emailChangeExpiry: true,
    isAdmin: true,
    bodyWeight: true,
    bodyWeightAutoUpdate: true,
    bio: true,
    profilePublic: true,
    profilePhotoPublic: true,
    bioPublic: true,
    bodyWeightPublic: true,
    liftsPublic: true,
    prefersKgs: true,
} satisfies Prisma.UserSelect;

// Passes the user from the 'jwt' callback to 'session', which run one after the other with the same token, so they're only
// loaded once. Not saved in the token itself, as that's stored in the session cookie.
const checkedUsers = new WeakMap<object, Prisma.UserGetPayload<{ select: typeof SESSION_USER_SELECT }>>();

const prismaAdapter = PrismaAdapter(prisma);

// Names from Google & GitHub may be invalid or already taken as a username. Usernames must be unique in the database,
// so they're checked before the user is created. Users without a valid name can set a username on '/account'.
const adapter: Adapter = {
    ...prismaAdapter,
    async createUser(user) {
        const name = user.name?.trim();
        const username = name && checkUsername(name).status ? await getUniqueName(name) : null;

        try {
            return await prismaAdapter.createUser!({ ...user, name: username });
        } catch (error) {
            // The username was taken by someone else in the meantime, so the user is created without one
            if (username === null || !isUniqueError(error)) throw error;
            return await prismaAdapter.createUser!({ ...user, name: null });
        }
    },
};

const config = {
    theme: {
        colorScheme: 'light',
        brandColor: '#F97316',
        buttonText: '#000000',
        logo: `${process.env.NEXT_PUBLIC_PRODUCTION_URL}/logo.webp`,
    },
    adapter,
    session: { strategy: 'jwt' },
    trustHost: true,
    // Failed sign-ins return to '/login' with an 'error' search param (e.g. an expired email link)
    pages: { signIn: '/login', error: '/login' },
    providers: [
        // Linking by email address is safe here, as only verified ones are used (see lib/verifiedEmail.ts)
        Google({
            allowDangerousEmailAccountLinking: true,
            profile: (profile: GoogleProfile) => ({
                id: profile.sub,
                name: profile.name,
                email: profile.email_verified ? profile.email : null,
                image: profile.picture,
            }),
        }),
        GitHub({
            allowDangerousEmailAccountLinking: true,
            userinfo: {
                url: 'https://api.github.com/user',
                request: ({ tokens }: { tokens: { access_token?: string } }) => getGitHubProfile(tokens.access_token),
            },
        }),
        Resend({
            from: process.env.NEXT_PUBLIC_EMAIL_FROM,
            sendVerificationRequest: sendVerificationRequestCustom,
        }),
        Credentials({
            credentials: {
                email: { label: 'Email', type: 'email' },
                password: { label: 'Password', type: 'password' },
            },
            authorize: async (credentials, req) => {
                const { email, password } = credentials;
                if (typeof email !== 'string' || typeof password !== 'string') return null;
                if (email.length === 0 || password.length === 0) return null;

                // Unknown emails are counted too, so the limit doesn't reveal which emails have an account
                if (!(await countPasswordAttempt(email, req))) throw new TooManyPasswordsError();

                const user = await findUserByEmail(email);

                if (!user || !user.password) return null;

                const isValid = await bcrypt.compare(password, user.password);

                if (!isValid) return null;

                await forgetPasswordAttempt(email, req);

                if (!user.emailVerified) {
                    // Expired accounts are deleted, rather than asking the user to verify one that can't be
                    await deleteExpiredAccounts();
                    const exists = await prisma.user.findUnique({ where: { id: user.id }, select: { id: true } });
                    throw exists ? new EmailNotVerifiedError() : new AccountExpiredError();
                }

                return user;
            },
        }),
    ],
    callbacks: {
        async signIn({ user, account, email }) {
            // Also called when a magic link is requested, before the user has proven they own the email address
            if (email?.verificationRequest) return true;

            // No verified email address (see lib/verifiedEmail.ts). Accounts which are already linked aren't affected, as
            // 'user' is then the existing user.
            if (!user.email) return '/login?error=UnverifiedEmail';

            const provesEmail =
                account?.provider === 'google' || account?.provider === 'github' || account?.provider === 'resend';

            if (provesEmail && user.email) {
                const existingUser = await prisma.user.findUnique({
                    where: { email: user.email },
                    select: { emailVerified: true },
                });

                // Any password on an unverified account may have been set by someone who doesn't own the email address,
                // so it is removed. The user can set a new one from '/account'.
                if (existingUser && !existingUser.emailVerified) {
                    await prisma.user.update({
                        where: { email: user.email },
                        data: {
                            emailVerified: new Date(),
                            password: null,
                            emailVerificationToken: null,
                            emailVerificationExpiry: null,
                        },
                    });
                }
            }
            return true;
        },
        async jwt({ token, account }) {
            // Only sessions from before these were added are missing a 'sessionId'
            token.sessionId ??= crypto.randomUUID();

            // 'account' is only provided when signing in
            if (account) {
                token.provider = account.provider;
                token.signedInAt = Date.now();
                return token;
            }

            let user;
            try {
                user = await prisma.user.findUnique({
                    where: { id: token.sub },
                    select: SESSION_USER_SELECT,
                });
            } catch (error) {
                // Keeps the token, and 'session' below returns 'getUnavailableSession'
                console.error('Session check error:', error);
                token.unavailable = true;
                return token;
            }
            delete token.unavailable;

            // Returning null signs this device out: the account was deleted, or its password was changed on another device
            if (!user) return null;
            const signedInAt = (token.signedInAt as number | undefined) ?? 0;
            const expired = user.sessionsValidFrom !== null && signedInAt < user.sessionsValidFrom.getTime();
            if (expired && token.sessionId !== user.keptSessionId) return null;

            checkedUsers.set(token, user);
            return token;
        },
        async session({ session, token }) {
            if (token.unavailable) return getUnavailableSession(session.expires);

            if (session.user && token.sub) {
                const user = checkedUsers.get(token);
                if (!user) return getUnavailableSession(session.expires);

                session.user.id = token.sub; // Used to link to the user's own profile ('/profiles/[id]')
                session.user.hasPassword = !!user.password;
                session.user.isAdmin = user.isAdmin;
                session.user.name = user.name;
                session.user.image = user.image;
                if (user.email) session.user.email = user.email;
                // Email address being changed to, so '/account' can ask for its code. null once the code expires.
                const changing = user.emailChangeExpiry !== null && user.emailChangeExpiry > new Date();
                session.user.pendingEmail = changing ? user.pendingEmail : null;
                session.user.bodyWeight = user.bodyWeight; // Stored in pounds
                session.user.bodyWeightAutoUpdate = user.bodyWeightAutoUpdate;
                session.user.bio = user.bio;
                // Privacy settings
                session.user.profilePublic = user.profilePublic;
                session.user.profilePhotoPublic = user.profilePhotoPublic;
                session.user.bioPublic = user.bioPublic;
                session.user.bodyWeightPublic = user.bodyWeightPublic;
                session.user.liftsPublic = user.liftsPublic;
                // Preferred unit. Used by 'UnitProvider'.
                session.user.prefersKgs = user.prefersKgs;
            }

            session.provider = token.provider as string | undefined;
            session.sessionId = token.sessionId as string | undefined;
            return session;
        },
    },
    events: {
        async createUser({ user }) {
            const existingUser = await prisma.user.findUnique({
                where: { email: user.email! },
                select: { id: true, image: true },
            });

            if (existingUser) {
                const updateData: { image?: string; emailVerified: Date } = {
                    emailVerified: new Date(),
                };

                // Handle OAuth image upload
                if (existingUser.image && isOAuthImageUrl(existingUser.image)) {
                    const cloudinaryUrl = await validateAndUploadOAuthImage(existingUser.image);
                    if (cloudinaryUrl) {
                        updateData.image = cloudinaryUrl;
                    }
                }

                await prisma.user.update({
                    where: { id: existingUser.id },
                    data: updateData,
                });
            }
        },
    },
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(config);
