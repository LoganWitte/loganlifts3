'use client';
import { signOut } from 'next-auth/react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { FaBars } from 'react-icons/fa';
import { FaX } from 'react-icons/fa6';
import { clearDrafts } from '@/lib/drafts';
import { withSignInRedirect } from '@/lib/signInRedirect';

const Navbar = () => {
    const { status } = useSession();
    const pathname = usePathname();
    const [menuOpen, setMenuOpen] = useState(false);

    // The navbar stays mounted between pages, so the mobile menu must be closed when a link is clicked
    const closeMenu = () => setMenuOpen(false);

    // Whether the last attempt to sign out failed. Cleared by trying again, or closing the message.
    const [signOutFailed, setSignOutFailed] = useState(false);

    async function handleSignOut() {
        setSignOutFailed(false);
        try {
            await signOut(); // Reloads the page
            clearDrafts();
        } catch {
            setSignOutFailed(true);
        }
    }

    // Sized by the navbar's own space ('@min-[66rem]') rather than the screen's, as the notch takes up some of it in landscape
    return (
        <nav
            aria-label="Main"
            className="@container sticky top-0 z-10 max-h-dvh w-full overflow-y-auto border-b border-black bg-orange-500 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
        >
            <div className="flex items-center justify-between p-4">
                <Link className="text-4xl text-black select-none" href="/" onClick={closeMenu}>
                    LoganLifts™
                </Link>

                {/* Desktop Navigation - Hidden on mobile */}
                <div className="hidden flex-1 items-center justify-end gap-4 text-center text-white @min-[66rem]:flex">
                    <Link className="rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]" href="/calculator">
                        Lift Calculator
                    </Link>
                    <Link className="rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]" href="/plates">
                        Plate Calculator
                    </Link>
                    <Link className="rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]" href="/exercises">
                        Exercises
                    </Link>
                    <Link className="rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]" href="/profiles">
                        Profiles
                    </Link>
                    {status === 'authenticated' ? (
                        <>
                            <Link
                                className="min-w-22 rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]"
                                href="/lifts"
                            >
                                My Lifts
                            </Link>
                            <Link
                                className="min-w-22 rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]"
                                href="/account"
                            >
                                Account
                            </Link>
                            <button
                                className="min-w-22 rounded-lg bg-[#00000080] p-2 hover:cursor-pointer hover:bg-[#000000a0]"
                                onClick={handleSignOut}
                            >
                                Sign out
                            </button>
                        </>
                    ) : status === 'unauthenticated' ? (
                        <>
                            <Link
                                className="min-w-22 rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]"
                                href={withSignInRedirect('/login', pathname)}
                            >
                                Sign in
                            </Link>
                            <Link
                                className="min-w-22 rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]"
                                href={withSignInRedirect('/signup', pathname)}
                            >
                                Sign up
                            </Link>
                        </>
                    ) : (
                        <>
                            <div className="min-w-22 rounded-lg bg-[#00000080] p-2 select-none">Loading...</div>
                            <div className="min-w-22 rounded-lg bg-[#00000080] p-2 select-none">Loading...</div>
                        </>
                    )}
                </div>

                {/* Mobile Hamburger Button */}
                <button
                    className="flex flex-col rounded-lg border p-3 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] @min-[66rem]:hidden"
                    onClick={() => setMenuOpen(!menuOpen)}
                    aria-label="Toggle menu"
                    aria-expanded={menuOpen}
                >
                    {menuOpen ? <FaX className="scale-150" /> : <FaBars className="scale-150" />}
                </button>
            </div>

            {/* Mobile Menu */}
            {menuOpen && (
                <div className="flex flex-col gap-2 border-t border-black bg-orange-500 p-4 @min-[66rem]:hidden">
                    <Link
                        className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                        href="/calculator"
                        onClick={closeMenu}
                    >
                        Lift Calculator
                    </Link>
                    <Link
                        className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                        href="/plates"
                        onClick={closeMenu}
                    >
                        Plate Calculator
                    </Link>
                    <Link
                        className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                        href="/exercises"
                        onClick={closeMenu}
                    >
                        Exercises
                    </Link>
                    <Link
                        className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                        href="/profiles"
                        onClick={closeMenu}
                    >
                        Profiles
                    </Link>
                    {status === 'authenticated' ? (
                        <>
                            <Link
                                className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                                href="/lifts"
                                onClick={closeMenu}
                            >
                                My Lifts
                            </Link>
                            <Link
                                className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                                href="/account"
                                onClick={closeMenu}
                            >
                                Account
                            </Link>
                            <button
                                className="rounded-lg bg-[#00000080] p-2 text-left text-white hover:cursor-pointer hover:bg-[#000000a0]"
                                onClick={handleSignOut}
                            >
                                Sign out
                            </button>
                        </>
                    ) : status === 'unauthenticated' ? (
                        <>
                            <Link
                                className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                                href={withSignInRedirect('/login', pathname)}
                                onClick={closeMenu}
                            >
                                Sign in
                            </Link>
                            <Link
                                className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                                href={withSignInRedirect('/signup', pathname)}
                                onClick={closeMenu}
                            >
                                Sign up
                            </Link>
                        </>
                    ) : (
                        <>
                            <div className="rounded-lg bg-[#00000080] p-2 text-white select-none">Loading...</div>
                            <div className="rounded-lg bg-[#00000080] p-2 text-white select-none">Loading...</div>
                        </>
                    )}
                </div>
            )}

            {signOutFailed && (
                <div
                    role="alert"
                    className="flex flex-row items-center justify-center gap-2 border-t border-black bg-white px-4 py-2 text-sm text-red-700"
                >
                    You&apos;re still signed in, as the server failed to respond. Confirm internet connection or try
                    again later.
                    <button
                        type="button"
                        aria-label="Close message"
                        className="rounded-full p-1 text-black hover:cursor-pointer hover:bg-stone-300"
                        onClick={() => setSignOutFailed(false)}
                    >
                        <FaX />
                    </button>
                </div>
            )}
        </nav>
    );
};

export default Navbar;
