import type { Metadata } from 'next';
import { Suspense } from 'react';
import RequestForm from './RequestForm';
import RequestLoading from './RequestLoading';

export const metadata: Metadata = { title: 'Verify email' };

const Page = () => {
    return (
        <Suspense fallback={<RequestLoading />}>
            <RequestForm />
        </Suspense>
    );
};

export default Page;
