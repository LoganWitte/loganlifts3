import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import type { Prisma } from '@/generated/prisma/client';
import type { ReportedUser, ReportedUsersResponse } from '@/lib/models';
import { getNotAdminResponse, toForcedPrivate } from '@/lib/moderationServer';

const PER_PAGE = 20;

// Admin only. Fetches users a page at a time, for '/admin/reports'.
// Usage: GET '/api/reports/get?view=<open|history>&sort=<most|oldest>&search=<username or email>&page=<1+>'
// - open: users with reports which haven't been handled, sorted by the most reports, or the oldest report
// - history: users who admins made a decision about before, most recent first. With a search, it's every user instead.
export async function GET(req: Request) {
    const session = await auth();
    const notAdminResponse = getNotAdminResponse(session);
    if (notAdminResponse !== null) return notAdminResponse;

    const params = new URL(req.url).searchParams;
    const search = (params.get('search') ?? '').trim();
    const page = Math.max(parseInt(params.get('page') ?? '') || 1, 1);
    const skip = (page - 1) * PER_PAGE;
    const userWhere: Prisma.UserWhereInput =
        search !== ''
            ? {
                  OR: [
                      { name: { contains: search, mode: 'insensitive' } },
                      { email: { contains: search, mode: 'insensitive' } },
                  ],
              }
            : {};

    // The users on this page, in order
    let ids: string[];
    let total: number;
    if (params.get('view') !== 'history') {
        const oldestFirst = { _min: { createdAt: 'asc' as const } };
        const mostFirst = { _count: { id: 'desc' as const } };
        const [groups, count] = await Promise.all([
            prisma.report.groupBy({
                by: ['reportedUserId'],
                where: { reportedUser: userWhere },
                orderBy: [
                    ...(params.get('sort') === 'oldest' ? [oldestFirst, mostFirst] : [mostFirst, oldestFirst]),
                    { reportedUserId: 'asc' },
                ],
                skip,
                take: PER_PAGE,
            }),
            prisma.user.count({ where: { ...userWhere, reportsReceived: { some: {} } } }),
        ]);
        ids = groups.map(({ reportedUserId }) => reportedUserId);
        total = count;
    } else if (search !== '') {
        const [users, count] = await Promise.all([
            prisma.user.findMany({
                where: userWhere,
                orderBy: [{ name: 'asc' }, { id: 'asc' }],
                skip,
                take: PER_PAGE,
                select: { id: true },
            }),
            prisma.user.count({ where: userWhere }),
        ]);
        ids = users.map(({ id }) => id);
        total = count;
    } else {
        const [groups, count] = await Promise.all([
            prisma.moderation.groupBy({
                by: ['userId'],
                orderBy: [{ _max: { createdAt: 'desc' } }, { userId: 'asc' }],
                skip,
                take: PER_PAGE,
            }),
            prisma.user.count({ where: { moderations: { some: {} } } }),
        ]);
        ids = groups.map(({ userId }) => userId);
        total = count;
    }

    const [users, reports] = await Promise.all([
        prisma.user.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                name: true,
                email: true,
                forcedPrivate: true,
                forcedPrivateUntil: true,
                _count: { select: { moderations: { where: { actions: { isEmpty: false } } } } },
            },
        }),
        prisma.report.groupBy({
            by: ['reportedUserId', 'type'],
            where: { reportedUserId: { in: ids } },
            _count: true,
            _min: { createdAt: true },
            orderBy: { type: 'asc' },
        }),
    ]);

    const response: ReportedUsersResponse = {
        ok: true,
        total,
        perPage: PER_PAGE,
        users: ids.flatMap((id): ReportedUser[] => {
            const user = users.find((user) => user.id === id);
            if (user === undefined) return []; // Deleted in the meantime
            const userReports = reports.filter((group) => group.reportedUserId === id);
            const oldest = userReports.map((group) => group._min.createdAt!.getTime());
            return [
                {
                    id,
                    name: user.name,
                    email: user.email,
                    reportCount: userReports.reduce((sum, group) => sum + group._count, 0),
                    reportTypes: userReports.map(({ type }) => type),
                    oldestReport: oldest.length > 0 ? new Date(Math.min(...oldest)).toISOString() : null,
                    moderationCount: user._count.moderations,
                    forcedPrivate: toForcedPrivate(user),
                },
            ];
        }),
    };
    return NextResponse.json(response);
}
