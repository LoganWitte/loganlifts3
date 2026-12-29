import type { Metadata } from 'next';
import UserReports from './UserReports';

export const metadata: Metadata = { title: 'Reported user' };

// Admin access to this page is enforced by middleware
export default async function ReportedUserPage({ params }: PageProps<'/admin/reports/[id]'>) {
    const { id } = await params;
    return <UserReports key={id} userId={id} />;
}
