import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/constants';

// Tells search engines which pages to skip. Served at '/robots.txt'.
// Profiles aren't listed here, as search engines must visit them to see that they shouldn't be shown ('noindex').
export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/account', '/admin', '/lifts'] },
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
