import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CircleCheck, Ellipsis, EllipsisVertical, MonitorDown, Share, SquarePlus } from 'lucide-react';
import ContentsLinks from '@/app/components/ContentsLinks';

export const metadata: Metadata = {
    title: 'Get the app',
    description: 'Add LoganLifts to your iPhone, Android phone, or computer, and open it like an app.',
};

// Section heading, linked from the contents list
const SectionHeading = ({ id, children }: { id: string; children: ReactNode }) => {
    return (
        <h2 id={id} className="mt-6 mb-2 scroll-mt-4 text-center text-lg font-semibold sm:text-xl">
            {children}
        </h2>
    );
};

// White card with numbered steps, matching cards elsewhere in this project
const Steps = ({ steps }: { steps: ReactNode[] }) => {
    return (
        <ol className="flex w-full flex-col gap-3 rounded-md border-2 border-black bg-white p-3 text-left sm:text-lg">
            {steps.map((step, i) => (
                <li key={i} className="flex flex-row items-start gap-3">
                    <span
                        aria-hidden="true" // Screen readers already number the list
                        className="flex size-7 shrink-0 items-center justify-center rounded-full border border-black bg-orange-500 text-base font-semibold"
                    >
                        {i + 1}
                    </span>
                    <div>{step}</div>
                </li>
            ))}
        </ol>
    );
};

// Name of something to tap, with the icon shown beside it on the device
const Tap = ({ children, icon }: { children: ReactNode; icon?: ReactNode }) => {
    return (
        <span className="font-semibold whitespace-nowrap">
            {children}
            {icon && <span className="ml-1 inline-block align-text-bottom">{icon}</span>}
        </span>
    );
};

// Extra help below a step
const Hint = ({ children }: { children: ReactNode }) => {
    return <div className="text-sm text-stone-600">{children}</div>;
};

// How to add the site to a home screen (see manifest.ts), linked from the home page
const Page = () => {
    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-[60vw] sm:max-w-3xl sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">
                Get the LoganLifts App
            </h1>

            {/* Only displayed in the installed app */}
            <div className="installed:flex mx-4 mb-2 hidden flex-row items-center justify-center gap-2 rounded-md border-2 border-black bg-white p-2 sm:text-lg">
                <CircleCheck className="shrink-0 text-green-800" />
                <span>You&apos;re all set! You&apos;re using the app right now.</span>
            </div>

            <div className="mx-4 mb-3 sm:text-lg">
                Open LoganLifts from its own icon, in its own window. It&apos;s free, only takes a minute, and
                there&apos;s nothing to download from an app store.
            </div>

            <ContentsLinks
                links={[
                    { id: 'iphone', label: 'iPhone & iPad' },
                    { id: 'android', label: 'Android' },
                    { id: 'computer', label: 'Computer' },
                    { id: 'good-to-know', label: 'Good to know' },
                ]}
            />

            <div className="flex w-full flex-col items-center px-0 sm:px-4">
                <SectionHeading id="iphone">iPhone & iPad</SectionHeading>
                <Steps
                    steps={[
                        <>
                            Open <span className="font-semibold">loganlifts.app</span> in <Tap>Safari</Tap>.
                            <Hint>If you opened this page from another app, switch to Safari first.</Hint>
                        </>,
                        <>
                            Tap <Tap icon={<Share size={20} />}>Share</Tap>.
                            <Hint>
                                Can&apos;t see it? Tap{' '}
                                <Ellipsis size={16} aria-label="the three dots" className="inline align-text-bottom" />{' '}
                                next to the address bar first.
                            </Hint>
                        </>,
                        <>
                            Scroll down and tap <Tap icon={<SquarePlus size={20} />}>Add to Home Screen</Tap>.
                        </>,
                        <>
                            Tap <Tap>Add</Tap>.<Hint>If you see &quot;Open as Web App&quot;, leave it on.</Hint>
                        </>,
                    ]}
                />

                <SectionHeading id="android">Android</SectionHeading>
                <h3 className="mb-1 font-semibold">Chrome</h3>
                <Steps
                    steps={[
                        <>
                            Open <span className="font-semibold">loganlifts.app</span> in <Tap>Chrome</Tap>.
                        </>,
                        <>
                            Tap the <Tap icon={<EllipsisVertical size={20} />}>menu</Tap> at the top right.
                        </>,
                        <>
                            Tap <Tap>Add to Home screen</Tap>.
                        </>,
                        <>
                            Tap <Tap>Install</Tap>, then follow the instructions.
                        </>,
                    ]}
                />

                <h3 className="mt-3 mb-1 font-semibold">Firefox</h3>
                <Steps
                    steps={[
                        <>
                            Open <span className="font-semibold">loganlifts.app</span> in <Tap>Firefox</Tap>.
                        </>,
                        <>
                            Tap the <Tap icon={<EllipsisVertical size={20} />}>menu</Tap> next to the address bar.
                        </>,
                        <>
                            Tap <Tap>Install</Tap>.
                            <Hint>Can&apos;t see it? Look for &quot;Add to Home screen&quot; instead.</Hint>
                        </>,
                        <>
                            Tap <Tap>Add automatically</Tap>, or drag the icon to where you want it.
                        </>,
                    ]}
                />

                <SectionHeading id="computer">Computer</SectionHeading>
                <h3 className="mb-1 font-semibold">Chrome</h3>
                <Steps
                    steps={[
                        <>
                            Open <span className="font-semibold">loganlifts.app</span>, then click{' '}
                            <Tap icon={<MonitorDown size={20} />}>Install</Tap> at the right of the address bar.
                            <Hint>
                                Can&apos;t see it? Open the menu at the top right, then choose &quot;Cast, save, and
                                share&quot; and &quot;Install page as app&quot;.
                            </Hint>
                        </>,
                        <>Follow the instructions to finish.</>,
                    ]}
                />
                <h3 className="mt-3 mb-1 font-semibold">Firefox on Windows</h3>
                <Steps
                    steps={[
                        <>
                            Open <span className="font-semibold">loganlifts.app</span>, then click{' '}
                            <Tap icon={<MonitorDown size={20} />}>Add tab to taskbar</Tap> in the address bar.
                            <Hint>
                                Can&apos;t see it? Update Firefox, and make sure you&apos;re not in a private window.
                            </Hint>
                        </>,
                        <>
                            If Windows asks to pin LoganLifts to your taskbar, choose <Tap>Yes</Tap>.
                            <Hint>You can also open it from the Start menu.</Hint>
                        </>,
                    ]}
                />
                <Hint>Firefox can&apos;t do this on Mac or Linux yet. Use another browser listed here instead.</Hint>
                <h3 className="mt-3 mb-1 font-semibold">Safari on Mac</h3>
                <Steps
                    steps={[
                        <>
                            Open <span className="font-semibold">loganlifts.app</span>, then click{' '}
                            <Tap icon={<Share size={20} />}>Share</Tap>.
                        </>,
                        <>
                            Click <Tap>Add to Dock</Tap>, then <Tap>Add</Tap>.<Hint>Needs macOS Sonoma or later.</Hint>
                        </>,
                    ]}
                />

                <SectionHeading id="good-to-know">Good to know</SectionHeading>
                <ul className="flex w-full list-disc flex-col gap-2 rounded-md border-2 border-black bg-white p-3 pl-8 text-left sm:text-lg">
                    <li>
                        <span className="font-semibold">You may need to sign in again.</span> On iPhone and iPad, the
                        app doesn&apos;t share Safari&apos;s sign-in.
                    </li>
                    <li>
                        <span className="font-semibold">Email sign-in links open in your browser</span>, not the app. If
                        that&apos;s how you usually sign in, add a password on your{' '}
                        <Link
                            href="/account#password"
                            className="text-blue-700 underline hover:underline sm:no-underline"
                        >
                            account page
                        </Link>{' '}
                        first, then use it in the app.
                    </li>
                    <li>
                        <span className="font-semibold">You still need an internet connection</span> to open the app and
                        log lifts.
                    </li>
                    <li>
                        <span className="font-semibold">It stays up to date by itself.</span> Your lifts are saved to
                        your account, so removing the app doesn&apos;t delete them.
                    </li>
                </ul>
            </div>

            <Link href="/" className="mt-4 text-blue-700 underline hover:underline sm:no-underline">
                Back to home
            </Link>
        </div>
    );
};

export default Page;
