'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { fetchJson } from '@/lib/fetchJson';

const LINK_CLASS = 'text-blue-700 underline hover:underline sm:no-underline';

// Links to every admin page, with how much is waiting. Only displayed to admins.
// The pages & API routes check this themselves, so hiding it is only to keep the page simple for everyone else.
const AdminLinks = () => {
    const { data } = useSession();
    const isAdmin = data?.user?.isAdmin === true;
    const [counts, setCounts] = useState<{ reportedUsers: number; suggestions: number } | null>(null);

    useEffect(() => {
        if (!isAdmin) return;
        let cancelled = false;
        // The links still work without them
        fetchJson('/api/reports/count').then(({ ok, data }) => {
            if (ok && !cancelled) setCounts(data);
        });
        return () => {
            cancelled = true;
        };
    }, [isAdmin]);

    if (!isAdmin) return null;

    return (
        <nav
            aria-labelledby="admin-links"
            className="mb-3 flex w-full flex-col items-center rounded-md border-2 border-black bg-white p-3"
        >
            <h2 id="admin-links" className="font-bold sm:text-lg">
                Admin
            </h2>
            <ul>
                <li>
                    <Link href="/admin/reports" className={LINK_CLASS}>
                        Reports
                    </Link>
                    {counts !== null &&
                        ` (${counts.reportedUsers} reported ${counts.reportedUsers === 1 ? 'user' : 'users'})`}
                </li>
                <li>
                    <Link href="/admin/exercises" className={LINK_CLASS}>
                        Moderate exercises
                    </Link>
                    {counts !== null && ` (${counts.suggestions} suggested)`}
                </li>
                <li>
                    <Link href="/admin/exercises/bulkinput" className={LINK_CLASS}>
                        Bulk input exercises
                    </Link>
                </li>
            </ul>
        </nav>
    );
};

export default AdminLinks;
