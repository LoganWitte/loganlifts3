'use client';
import { signOut } from 'next-auth/react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { FaBars } from 'react-icons/fa';
import { FaX } from 'react-icons/fa6';
import { withSignInRedirect } from '@/lib/signInRedirect';

const Navbar = () => {
    const { status } = useSession();
    const pathname = usePathname();
    const [menuOpen, setMenuOpen] = useState(false);

    // The navbar stays mounted between pages, so the mobile menu must be closed when a link is clicked
    const closeMenu = () => setMenuOpen(false);

    return (
        <nav className="sticky top-0 z-10 max-h-dvh w-full overflow-y-auto border-b border-black bg-orange-500">
            <div className="flex items-center justify-between p-4">
                <Link className="text-4xl text-black select-none" href="/" onClick={closeMenu}>
                    LoganLifts™
                </Link>

                {/* Desktop Navigation - Hidden on mobile */}
                <div className="hidden flex-1 items-center justify-end gap-4 text-center text-white md:flex">
                    <Link className="rounded-lg bg-[#00000080] p-2 select-none hover:bg-[#000000a0]" href="/calculator">
                        Lift Calculator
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
                                href="/account"
                            >
                                Account
                            </Link>
                            <button
                                className="min-w-22 rounded-lg bg-[#00000080] p-2 hover:cursor-pointer hover:bg-[#000000a0]"
                                onClick={() => signOut()}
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
                    className="flex flex-col rounded-lg border p-3 hover:cursor-pointer hover:bg-[oklch(63.5%_0.213_47.604)] md:hidden"
                    onClick={() => setMenuOpen(!menuOpen)}
                    aria-label="Toggle menu"
                    aria-expanded={menuOpen}
                >
                    {menuOpen ? <FaX className="scale-150" /> : <FaBars className="scale-150" />}
                </button>
            </div>

            {/* Mobile Menu */}
            {menuOpen && (
                <div className="flex flex-col gap-2 border-t border-black bg-orange-500 p-4 md:hidden">
                    <Link
                        className="rounded-lg bg-[#00000080] p-2 text-white select-none hover:bg-[#000000a0]"
                        href="/calculator"
                        onClick={closeMenu}
                    >
                        Lift Calculator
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
                                href="/account"
                                onClick={closeMenu}
                            >
                                Account
                            </Link>
                            <button
                                className="rounded-lg bg-[#00000080] p-2 text-left text-white hover:cursor-pointer hover:bg-[#000000a0]"
                                onClick={() => signOut()}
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
        </nav>
    );
};

export default Navbar;
