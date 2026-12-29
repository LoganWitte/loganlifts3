import Link from 'next/link';
import { CONTACT_EMAIL } from '@/lib/constants';

// Displayed at the bottom of every page
const Footer = () => {
    return (
        <footer className="flex flex-row flex-wrap items-center justify-center gap-x-6 gap-y-1 border-t border-black bg-stone-300 p-3 pr-[calc(0.75rem+env(safe-area-inset-right))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[calc(0.75rem+env(safe-area-inset-left))] text-sm text-black">
            <Link href="/privacy" className="underline">
                Privacy policy
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
                Contact
            </a>
        </footer>
    );
};

export default Footer;
