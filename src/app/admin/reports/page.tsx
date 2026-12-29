import type { Metadata } from 'next';
import ReportList from './ReportList';

export const metadata: Metadata = { title: 'Reports' };

// Admin access to this page is enforced by middleware
export default function AdminReportsPage() {
    return <ReportList />;
}
