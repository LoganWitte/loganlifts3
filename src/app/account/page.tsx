'use client'

import { useSession } from "next-auth/react";
import ContentsLinks from "@/app/components/ContentsLinks";
import BioForm from "./BioForm";
import BodyWeightForm from "./BodyWeightForm";
import DeleteAccountForm from "./DeleteAccountForm";
import GeneralSettings from "./GeneralSettings";
import PasswordForm from "./PasswordForm";
import PrivacySettingsForm from "./PrivacySettingsForm";
import ProfilePhoto from "./ProfilePhoto";
import UsernameForm from "./UsernameForm";

// Each section is its own component, which loads & saves its own part of the user's account.
// Their ids (e.g. 'body-weight') are used by the links at the top of the page.
const Page = () => {

    const { data: session } = useSession();

    return (
        <div className="flex flex-col items-center justify-center text-center p-4 sm:m-4 bg-slate-200 sm:border-t border-b sm:border-l sm:border-r border-black text-black min-w-full sm:min-w-160">

            <h1 className="flex flex-row justify-center text-xl sm:text-2xl font-semibold mb-2">
                Account
            </h1>

            <div className="mb-3">
                <ContentsLinks links={[
                    { id: "profile-photo", label: "Profile photo" },
                    { id: "username", label: "Username" },
                    { id: "bio", label: "Bio" },
                    { id: "body-weight", label: "Body weight" },
                    { id: "password", label: "Password" },
                    { id: "general-settings", label: "General settings" },
                    { id: "privacy", label: "Privacy" },
                    { id: "delete-account", label: "Delete account" },
                ]} />
            </div>

            <div className="flex flex-row justify-center sm:text-lg mx-4">
                <span className="mr-1">Username:</span>
                &quot;
                <span className="font-bold">{session?.user?.name || "user"}</span>
                &quot;
            </div>

            <div className="flex flex-row justify-center sm:text-lg mx-4 mb-2">
                <span className="mr-1">Email address: &quot;<span className="font-bold">{session?.user?.email || "email@address.com"}&quot;</span></span>
            </div>

            <ProfilePhoto />
            <UsernameForm />
            <BioForm />
            <BodyWeightForm />
            <PasswordForm />
            <GeneralSettings />
            <PrivacySettingsForm />
            <DeleteAccountForm />

        </div>
    );
}

export default Page;
