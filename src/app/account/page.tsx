'use client';

import { useSession } from 'next-auth/react';
import ContentsLinks from '@/app/components/ContentsLinks';
import AccountNotices from './AccountNotices';
import AdminLinks from './AdminLinks';
import BioForm from './BioForm';
import BodyWeightForm from './BodyWeightForm';
import DeleteAccountForm from './DeleteAccountForm';
import DownloadData from './DownloadData';
import EmailForm from './EmailForm';
import GeneralSettings from './GeneralSettings';
import PasswordForm from './PasswordForm';
import PrivacySettingsForm from './PrivacySettingsForm';
import ProfilePhoto from './ProfilePhoto';
import UsernameForm from './UsernameForm';

// Each section is its own component, which loads & saves its own part of the user's account.
// Their ids (e.g. 'body-weight') are used by the links at the top of the page.
const Page = () => {
    const { data: session, status } = useSession();
    const placeholder = status === 'loading' ? 'Loading...' : status === 'authenticated' ? 'Not set' : 'Not available';

    return (
        <div className="flex w-full flex-col items-center justify-center border-b border-black bg-slate-200 p-4 text-center text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-xl font-semibold sm:text-2xl">Account</h1>

            <AccountNotices />
            <AdminLinks />

            <div className="mb-3">
                <ContentsLinks
                    links={[
                        { id: 'profile-photo', label: 'Profile photo' },
                        { id: 'username', label: 'Username' },
                        { id: 'email', label: 'Email' },
                        { id: 'bio', label: 'Bio' },
                        { id: 'body-weight', label: 'Body weight' },
                        { id: 'password', label: 'Password' },
                        { id: 'general-settings', label: 'General settings' },
                        { id: 'privacy', label: 'Privacy' },
                        { id: 'download-data', label: 'Download my data' },
                        { id: 'delete-account', label: 'Delete account' },
                    ]}
                />
            </div>

            <div className="mx-4 flex flex-row justify-center sm:text-lg">
                <span className="mr-1">Username:</span>
                {session?.user?.name ? (
                    <span className="font-bold">{session.user.name}</span>
                ) : (
                    <span className="text-stone-600">{placeholder}</span>
                )}
            </div>

            <div className="mx-4 mb-2 flex flex-row flex-wrap justify-center sm:text-lg">
                <span className="mr-1">Email address:</span>
                {session?.user?.email ? (
                    <span className="min-w-0 font-bold break-all">{session.user.email}</span>
                ) : (
                    <span className="text-stone-600">{placeholder}</span>
                )}
            </div>

            <ProfilePhoto />
            <UsernameForm />
            <EmailForm />
            <BioForm />
            <BodyWeightForm />
            <PasswordForm />
            <GeneralSettings />
            <PrivacySettingsForm />
            <DownloadData />
            <DeleteAccountForm />
        </div>
    );
};

export default Page;
