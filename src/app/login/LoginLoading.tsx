'use client';

const Page = () => {
    return (
        <div className="flex w-full flex-col border-b border-black bg-slate-200 p-4 text-black sm:m-4 sm:w-auto sm:min-w-144 sm:border-t sm:border-r sm:border-l md:min-w-160">
            <h1 className="mb-2 flex flex-row justify-center text-2xl font-semibold">Sign in to LoganLifts</h1>
            <div className="mx-4 mb-2 flex flex-row justify-center text-lg">Loading...</div>
        </div>
    );
};

export default Page;
