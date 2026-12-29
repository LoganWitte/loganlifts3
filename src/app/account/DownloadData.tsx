'use client';

import { FaFileArrowDown, FaTable } from 'react-icons/fa6';
import { useUnitContext } from '@/app/components/contextProviders/UnitProvider';
import { fetchJson } from '@/lib/fetchJson';
import { buildLiftsCsv } from '@/lib/liftsCsv';
import type { AccountExport } from '@/lib/models';
import { saveFile } from '@/lib/saveFile';
import { useFormStatus } from '@/lib/useFormStatus';
import AccountButton from './AccountButton';
import FormOutput from './FormOutput';

// 'Download my data' section of '/account'
const DownloadData = () => {
    const { useKgs } = useUnitContext();
    const { loading, message, start, succeed, fail, clear } = useFormStatus();

    async function handleDownload(format: 'lifts' | 'everything') {
        start();
        const { ok, data: response } = await fetchJson('/api/account/export');
        if (!ok) {
            fail(response.error ?? 'Something went wrong. Try again later.');
            return;
        }

        const data: AccountExport = response.data;
        if (format === 'lifts' && data.lifts.length === 0) {
            fail('No lifts logged yet.');
            return;
        }

        const saved =
            format === 'lifts'
                ? await saveFile('loganlifts-lifts.csv', 'text/csv', buildLiftsCsv(data.lifts, useKgs))
                : await saveFile('loganlifts-data.json', 'application/json', JSON.stringify(data, null, 2));

        succeed(saved ? 'Your file is ready.' : 'The file was not saved.');
        if (!saved) clear();
    }

    return (
        <section id="download-data" className="mb-3 flex min-w-[80%] scroll-mt-4 flex-col">
            <h2 className="mx-4 flex flex-row justify-center font-bold sm:text-lg">Download my data:</h2>

            {/* 'w-0 min-w-full' fills the section's width without widening it */}
            <div className="w-0 min-w-full px-4 text-sm text-stone-600">
                The spreadsheet has every lift you&apos;ve logged, in {useKgs ? 'kilograms' : 'pounds'}. The other file
                has everything stored about your account, in a format meant for other apps (JSON).
            </div>

            <AccountButton loading={loading} onClick={() => handleDownload('lifts')}>
                <FaTable className="mr-4 ml-2 scale-160" />
                Download lifts
            </AccountButton>
            <AccountButton loading={loading} onClick={() => handleDownload('everything')}>
                <FaFileArrowDown className="mr-4 ml-2 scale-160" />
                Download everything
            </AccountButton>

            <FormOutput message={message} />
        </section>
    );
};

export default DownloadData;
