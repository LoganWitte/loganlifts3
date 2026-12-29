// Saves a file made in the browser to the user's device.
// Apps installed on iPhone & iPad can't download files, so the share menu is opened instead ("Save to Files" is one of its
// options). Returns false if the user closed it.
export async function saveFile(name: string, type: string, content: string): Promise<boolean> {
    const file = new File([content], name, { type });

    const isAppleApp = 'standalone' in navigator && navigator.standalone === true;
    if (isAppleApp && navigator.canShare?.({ files: [file] })) {
        try {
            await navigator.share({ files: [file] });
            return true;
        } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return false;
            // Otherwise tries to download it instead
        }
    }

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000); // Some browsers are still reading it after 'click'
    return true;
}
