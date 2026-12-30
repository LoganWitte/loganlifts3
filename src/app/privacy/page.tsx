import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, VERIFICATION_LINK_EXPIRY_HOURS } from '@/lib/constants';

export const metadata: Metadata = {
    title: 'Privacy policy',
    description: 'What LoganLifts stores about you, who can see it, and how to download or delete it.',
};

// Change this whenever the policy changes
const LAST_UPDATED = 'December 30, 2026';

const LINK_CLASS = 'text-blue-700 underline';

const Section = ({ title, children }: { title: string; children: ReactNode }) => {
    return (
        <section className="flex flex-col gap-2">
            <h2 className="mt-3 text-lg font-semibold sm:text-xl">{title}</h2>
            {children}
        </section>
    );
};

const List = ({ children }: { children: ReactNode }) => {
    return <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>;
};

// Must match what the site really does. Update it when storing something new about users, sharing data with another service,
// or changing who can see something (see also '/api/account/export').
const Page = () => {
    return (
        <div className="flex w-full flex-col items-center border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-[60vw] sm:max-w-3xl sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="text-center text-xl font-semibold sm:text-2xl">Privacy Policy</h1>
            <p className="mb-3 text-sm text-stone-600">Last updated {LAST_UPDATED}</p>

            <div className="flex w-full flex-col gap-2 rounded-md border-2 border-black bg-white p-4 text-left">
                <p>
                    LoganLifts stores what you enter so it can track your lifting. Your profile is private unless you
                    choose to make it public. We don&apos;t sell your data, show ads, or use analytics or tracking
                    cookies.
                </p>

                <Section title="What we store">
                    <List>
                        <li>
                            <strong>Your account:</strong> your email address, username, and password. Passwords are
                            hashed, so nobody can read them, including us.
                        </li>
                        <li>
                            <strong>Your profile:</strong> your photo and bio, if you add them.
                        </li>
                        <li>
                            <strong>Your training:</strong> your lifts, body weights, custom exercises, favorite
                            exercises, notes, and the names of machines you use. Other users can&apos;t see the machine
                            names.
                        </li>
                        <li>
                            <strong>Your settings:</strong> your preferred unit and privacy choices.
                        </li>
                        <li>
                            <strong>Attempts to sign in, and emails, reports, and exercise suggestions sent:</strong> we
                            count these to stop password guessing and spam. The counts use a scrambled version of your
                            email, IP address, and account ID, and expire within a day.
                        </li>
                        <li>
                            <strong>Reports:</strong> if you report someone&apos;s profile, photo, bio, or note, we
                            store your report with a copy of what you reported. We delete it once we&apos;ve handled it.
                        </li>
                        <li>
                            <strong>Decisions about reports:</strong> if you&apos;re reported, we keep a record of what
                            we decided and why, how many reports there were, and any username, bio, or notes we removed
                            or hid. It helps us handle repeated problems, and is deleted with your account.
                        </li>
                    </List>
                    <p>
                        We use this only to run LoganLifts: to show you your training, sign you in, keep accounts
                        secure, and send emails you ask for or need to know about, like password resets.
                    </p>
                </Section>

                <Section title="Signing in with Google or GitHub">
                    <p>
                        If you choose one of these, they send us your name, email address, and profile photo. We use
                        your email to find or create your account. When your account is first created, your name becomes
                        your username if it can, and we save a copy of your photo. You can change or remove these on
                        your account page.
                    </p>
                    <p>
                        We also store an ID and sign-in tokens from them, which link that sign-in to your account. We
                        never receive your Google or GitHub password, and we don&apos;t post anything or read your other
                        data there.
                    </p>
                </Section>

                <Section title="Who can see it">
                    <p>
                        New profiles are private, so other people can&apos;t see yours. If you make it public on your{' '}
                        <Link href="/account#privacy" className={LINK_CLASS}>
                            account page
                        </Link>
                        , anyone can see your username and when you joined, along with your photo, bio, body weight, and
                        lifts if you&apos;ve made each of them public. We ask search engines not to list profiles.
                    </p>
                    <List>
                        <li>
                            <strong>Always private to other users:</strong> your email address, custom exercises, body
                            weight history, favorite exercises, and notes on exercises.
                        </li>
                        <li>
                            <strong>Notes on lifts:</strong> private unless you make one public.
                        </li>
                        <li>
                            <strong>Machines:</strong> their names are always private. If your lifts are public, others
                            can see that a lift was done on a machine, and its pulley ratio.
                        </li>
                        <li>
                            <strong>Exercises you suggest:</strong> we can see your username and email address beside
                            them. If we approve one, everyone can use it, but it isn&apos;t shown as yours.
                        </li>
                        <li>
                            <strong>Reports you send:</strong> we can see your username and email address beside them.
                            We don&apos;t tell the person you reported.
                        </li>
                    </List>
                    <p>
                        If something you&apos;ve made public is reported, we may remove your photo or bio, reset your
                        username, make your notes private, or make your profile private for a time or permanently. Your
                        account page tells you what we did, but not who reported you.
                    </p>
                    <p>
                        The people who run LoganLifts can access stored data to keep the site working. We may also have
                        to share data if the law requires it.
                    </p>
                </Section>

                <Section title="Services we use">
                    <p>These companies handle data for us so the site can work:</p>
                    <List>
                        <li>
                            <strong>Vercel</strong> hosts the site, and keeps short-term logs that can include your IP
                            address.
                        </li>
                        <li>
                            <strong>Neon</strong> hosts the database, where everything above is stored except photos.
                        </li>
                        <li>
                            <strong>Cloudinary</strong> stores profile photos.
                        </li>
                        <li>
                            <strong>Resend</strong> sends our emails, so it handles your email address.
                        </li>
                    </List>
                    <p>They may store data in the United States or other countries.</p>
                </Section>

                <Section title="Cookies and your device">
                    <p>We only use cookies that are needed to sign you in and keep you signed in securely.</p>
                    <p>
                        If you start logging a lift or writing a note without saving it, it&apos;s kept on your own
                        device so you don&apos;t lose it. It isn&apos;t used after 12 hours, and it&apos;s removed when
                        you save it or sign out. The plate calculator also remembers your bar and plates on your device,
                        and the home page remembers how much space your recent exercises take up.
                    </p>
                </Section>

                <Section title="Your choices">
                    <List>
                        <li>
                            <strong>Download it:</strong> get a copy of your data from your{' '}
                            <Link href="/account#download-data" className={LINK_CLASS}>
                                account page
                            </Link>
                            .
                        </li>
                        <li>
                            <strong>Correct it:</strong> change your details and lifts whenever you like.
                        </li>
                        <li>
                            <strong>Delete it:</strong>{' '}
                            <Link href="/account#delete-account" className={LINK_CLASS}>
                                deleting your account
                            </Link>{' '}
                            permanently removes it, along with your lifts, notes, photo, custom exercises, and any
                            reports you sent or that are about you. Approved exercises you suggested stay, but are no
                            longer linked to you. Backups and logs kept by the services above may last a little longer.
                        </li>
                    </List>
                    <p>
                        We keep your data until you delete it or your account. If you sign up with a password but
                        don&apos;t verify your email within {VERIFICATION_LINK_EXPIRY_HOURS} hours, the account expires
                        and is deleted.
                    </p>
                </Section>

                <Section title="Children">
                    <p>
                        LoganLifts isn&apos;t meant for children under 13. If you think a child has made an account,
                        contact us and we&apos;ll delete it.
                    </p>
                </Section>

                <Section title="Changes and contact">
                    <p>
                        If this policy changes, we&apos;ll update this page and the date at the top. For questions or
                        requests about your data, email{' '}
                        <a href={`mailto:${CONTACT_EMAIL}`} className={LINK_CLASS}>
                            {CONTACT_EMAIL}
                        </a>
                        .
                    </p>
                </Section>
            </div>

            <Link href="/" className="mt-4 text-blue-700 underline hover:underline sm:no-underline">
                Back to home
            </Link>
        </div>
    );
};

export default Page;
