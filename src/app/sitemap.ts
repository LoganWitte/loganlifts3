import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/constants';
import { prisma } from '@/lib/prisma';

export const revalidate = 86400; // Updated daily, to include newly approved exercises

const PAGES = ['/', '/calculator', '/calculator/info', '/plates', '/exercises', '/profiles', '/install', '/privacy'];

// Lists pages for search engines. Served at '/sitemap.xml'.
// Only includes approved global exercises, as custom exercises are private. Profiles are left out on purpose.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const exercises = await prisma.exercise
        .findMany({
            where: { userId: null, isApproved: true },
            select: { URLSlug: true, updatedAt: true },
            orderBy: { name: 'asc' },
        })
        .catch((error) => {
            // The other pages can still be listed
            console.error('Sitemap error:', error);
            return [];
        });

    return [
        ...PAGES.map((path) => ({ url: `${SITE_URL}${path}` })),
        ...exercises.map(({ URLSlug, updatedAt }) => ({
            url: `${SITE_URL}/exercises/${URLSlug}`,
            lastModified: updatedAt,
        })),
    ];
}
