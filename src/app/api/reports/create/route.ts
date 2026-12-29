import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getNoUserResponse, isUniqueError } from '@/lib/accountServer';
import { CONTACT_EMAIL, MAX_REPORT_EMAILS_PER_DAY, MAX_REPORTS_PER_DAY } from '@/lib/constants';
import { buildEmail } from '@/lib/emailTemplate';
import type { ReportType } from '@/lib/models';
import { PUBLIC_LIFT_WHERE, canViewProfile } from '@/lib/profileServer';
import { hash, increment } from '@/lib/rateLimitServer';
import { checkReportDetails, normalizeReportDetails } from '@/lib/reportChecks';
import { readJsonBody, toStringValue } from '@/lib/requestBody';

const resend = new Resend(process.env.AUTH_RESEND_KEY);

const REPORT_TYPES: ReportType[] = ['Profile', 'Bio', 'Note', 'Photo'];

// Different for each reporter & thing reported, so the same report can't be saved twice, even at the same time
function getReportId(...parts: (string | null)[]): string {
    return hash(`report-id:${JSON.stringify(parts)}`);
}

// Reports something on another user's public profile to admins, who are emailed about it. Request body: 'CreateReportRequest'.
// Reporting the same thing again before it's handled replaces the details. Only the first open report about a user sends an
// email, as '/admin/reports' shows the rest beside it.
export async function POST(req: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return getNoUserResponse(session);
    }
    const reporterId = session.user.id;

    const body = await readJsonBody(req);
    const type = REPORT_TYPES.find((option) => option === body.type);
    const reportedUserId = toStringValue(body.userId);
    const liftId = type === 'Note' ? toStringValue(body.liftId) : null;
    if (type === undefined || reportedUserId === '' || liftId === '') {
        return NextResponse.json({ error: 'Invalid report.' }, { status: 400 });
    }
    if (reportedUserId === reporterId) {
        return NextResponse.json({ error: "You can't report yourself." }, { status: 400 });
    }

    const detailsCheck = checkReportDetails(toStringValue(body.details));
    if (!detailsCheck.status) {
        return NextResponse.json(
            { error: 'Invalid details provided.', details: { details: detailsCheck.errors } },
            { status: 400 },
        );
    }
    const details = normalizeReportDetails(toStringValue(body.details)) || null;

    if ((await increment(hash(`report:${reporterId}`), 24 * 60)) > MAX_REPORTS_PER_DAY) {
        return NextResponse.json(
            { error: "You've sent a lot of reports today. Try again tomorrow, or email us." },
            { status: 429 },
        );
    }

    // Only what the reporter can see, so this doesn't reveal whether anything private exists
    const user = await prisma.user.findUnique({
        where: { id: reportedUserId },
        select: {
            id: true,
            name: true,
            image: true,
            bio: true,
            profilePublic: true,
            forcedPrivate: true,
            forcedPrivateUntil: true,
            profilePhotoPublic: true,
            bioPublic: true,
            liftsPublic: true,
        },
    });
    let content: string | null = null;
    let isAvailable = user !== null && canViewProfile(user, reporterId);
    if (isAvailable && type === 'Bio') {
        content = user!.bioPublic ? user!.bio : null;
        isAvailable = content !== null;
    } else if (isAvailable && type === 'Photo') {
        content = user!.profilePhotoPublic ? user!.image : null;
        isAvailable = content !== null;
    } else if (isAvailable && type === 'Note') {
        const lift = user!.liftsPublic
            ? await prisma.lift.findFirst({
                  where: { id: liftId!, userId: reportedUserId, notePublic: true, ...PUBLIC_LIFT_WHERE },
                  select: { note: true },
              })
            : null;
        content = lift?.note ?? null;
        isAvailable = content !== null;
    }
    if (!isAvailable) {
        return NextResponse.json({ error: "This isn't public anymore, so it can't be reported." }, { status: 404 });
    }

    const id = getReportId(reporterId, reportedUserId, type, liftId);
    const isNew = await prisma.report
        .create({ data: { id, type, reporterId, reportedUserId, liftId, content, details } })
        .then(() => true)
        .catch((error) => {
            if (!isUniqueError(error)) throw error;
            return false;
        });
    if (!isNew) {
        // 'updateMany' doesn't throw an error if it was handled in the meantime
        await prisma.report.updateMany({ where: { id }, data: { content, details } });
        return NextResponse.json({ ok: true });
    }

    // The report is already saved, so it still worked if the email can't be sent. What was written isn't included.
    try {
        const openReports = await prisma.report.count({ where: { reportedUserId } });
        if (openReports > 1 || (await increment(hash('report-emails'), 24 * 60)) > MAX_REPORT_EMAILS_PER_DAY) {
            return NextResponse.json({ ok: true });
        }

        const reported = { Profile: 'profile', Bio: 'bio', Note: 'note on a lift', Photo: 'photo' }[type];
        const { error } = await resend.emails.send({
            from: process.env.NEXT_PUBLIC_EMAIL_FROM!,
            to: CONTACT_EMAIL,
            subject: 'LoganLifts - New report',
            ...buildEmail({
                heading: 'New report',
                button: 'View report',
                url: `${process.env.NEXT_PUBLIC_PRODUCTION_URL}/admin/reports/${reportedUserId}`,
                note: `Someone reported ${user!.name}'s ${reported}.`,
                ignoreNote: "You won't be emailed about more reports of this user until you handle it.",
            }),
        });
        if (error) console.error('Report email error:', error);
    } catch (error) {
        console.error('Report email error:', error);
    }

    return NextResponse.json({ ok: true });
}
