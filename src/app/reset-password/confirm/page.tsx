'use client';

import { Suspense, useEffect, useState } from 'react';
import ConfirmForm from './ConfirmForm';
import ConfirmLoading from './ConfirmLoading';

const Page = () => {
    const [resetToken, setResetToken] = useState<string | null | undefined>(null);

    // Token not present in URL bar: loads token from sessionStorage
    useEffect(() => {
        const tokenFromStorage = sessionStorage.getItem('resetToken');
        if (tokenFromStorage !== null && tokenFromStorage.length > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setResetToken(tokenFromStorage);
        } else {
            setResetToken(undefined);
        }
    }, []);

    return (
        <Suspense fallback={<ConfirmLoading />}>
            {resetToken === null ? <ConfirmLoading /> : <ConfirmForm tokenFromStorage={resetToken} />}
        </Suspense>
    );
};

export default Page;
