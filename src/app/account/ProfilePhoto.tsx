'use client';

import { useSession } from 'next-auth/react';
import { useRef } from 'react';
import Image from 'next/image';
import { FaImage, FaTrash } from 'react-icons/fa6';
import { getProfilePhotoLoader } from '@/lib/profilePhotoLoader';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

// 'Profile photo' section of '/account'
const ProfilePhoto = () => {
    const { data, update } = useSession();
    const imageURL: string | undefined = data?.user?.image || undefined;

    const fileInputRef = useRef<HTMLInputElement>(null);
    const { loading, message, start, succeed, fail } = useFormStatus();

    // Sends a request to '/api/account/profile-photo' ('POST' to upload, 'DELETE' to remove), displaying the result
    async function submitPhoto(options: RequestInit, successMessage: string, errorMessage: string) {
        start();

        try {
            const response = await fetch('/api/account/profile-photo', options);
            const data = await response.json();

            if (!response.ok) {
                fail(data.error ?? errorMessage);
                return;
            }

            succeed(successMessage);
            if (fileInputRef.current) fileInputRef.current.value = '';
            await update(); // Updates { data, status } ('useSession')
        } catch {
            fail(`${errorMessage} Please try again.`);
        }
    }

    function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (!file) return;

        if (file.size > MAX_FILE_SIZE) {
            fail('File size must be less than 5MB.');
            return;
        }

        const formData = new FormData();
        formData.append('file', file);
        submitPhoto(
            { method: 'POST', body: formData },
            'Profile photo updated successfully.',
            'Failed to upload image.',
        );
    }

    function handleRemove() {
        const confirmed = window.confirm(
            'Are you sure you would like to remove your existing profile photo? This action is permanent.',
        );
        if (!confirmed) return;

        submitPhoto({ method: 'DELETE' }, 'Profile photo removed successfully.', 'Failed to delete image.');
    }

    return (
        <div id="profile-photo" className="mx-4 mb-2 flex scroll-mt-4 flex-col items-center justify-center gap-2">
            <Image
                className="border-2 border-black"
                loader={getProfilePhotoLoader(imageURL)}
                src={imageURL !== undefined ? imageURL : '/default_avatar.webp'}
                alt={imageURL !== undefined ? "User's profile image" : 'Blank profile image'}
                width={300}
                height={300}
            />

            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />

            <AccountButton
                className="w-full"
                loading={loading}
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
            >
                <FaImage className="mr-1 text-2xl" />
                {imageURL !== undefined ? 'Upload new profile photo' : 'Upload profile photo'}
            </AccountButton>

            {imageURL !== undefined && (
                <AccountButton className="w-full" loading={loading} disabled={loading} onClick={handleRemove}>
                    <FaTrash className="mr-1 text-2xl" />
                    Remove existing profile photo
                </AccountButton>
            )}

            <FormOutput message={message} />
        </div>
    );
};

export default ProfilePhoto;
