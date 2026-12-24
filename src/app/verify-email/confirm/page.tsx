import type { Metadata } from 'next';
import { Suspense } from 'react';
import ConfirmForm from './ConfirmForm';
import ConfirmLoading from './ConfirmLoading';

export const metadata: Metadata = { title: 'Verify email' };

const Page = () => {
    return (
        <Suspense fallback={<ConfirmLoading />}>
            <ConfirmForm />
        </Suspense>
    );
};

export default Page;
