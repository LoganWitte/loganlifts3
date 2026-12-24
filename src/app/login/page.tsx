import type { Metadata } from 'next';
import { Suspense } from 'react';
import LoginForm from './LoginForm';
import LoginLoading from './LoginLoading';

export const metadata: Metadata = { title: 'Sign in' };

const Page = () => {
    return (
        <Suspense fallback={<LoginLoading />}>
            <LoginForm />
        </Suspense>
    );
};

export default Page;
