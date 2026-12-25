/** Keep in sync with SchoolIMS backend/services/media/sourceLinks.js. */
export function youtubeVideoId(value: string): string {
    const message = 'Paste a valid HTTPS YouTube watch, share, Shorts, live or embed link.';
    if (value.trim().length > 2048) throw new Error(message);
    if (!/^https:\/\/[a-z0-9.-]+\//i.test(value.trim()) || /[\\<>\s]/.test(value.trim()) ||
        /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(value.trim())) throw new Error(message);
    let url: URL;
    try {
        // RN 0.73's built-in URL has incomplete hostname and query support.
        const Parser = typeof navigator !== 'undefined' && navigator.product === 'ReactNative'
            ? require('react-native-url-polyfill').URL : URL;
        url = new Parser(value.trim());
    } catch { throw new Error(message); }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error(message);
    const host = url.hostname.toLowerCase();
    let id: string | null | undefined;
    if (host === 'youtu.be') {
        id = /^\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
        if (/^\/watch\/?$/.test(url.pathname) && url.searchParams.getAll('v').length === 1) id = url.searchParams.get('v');
        else id = /^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
    } else if (['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
        id = /^\/embed\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
    }
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error(message);
    return id;
}

export function validateMediaSource(provider: string, reference: string) {
    if (provider === 'youtube') {
        youtubeVideoId(reference);
        return { provider: 'youtube', url: reference.trim() };
    }
    if (provider === 'nexsyrus_cdn') {
        if (!reference.trim() || reference.trim().length > 500) throw new Error('Enter the private R2 video object key.');
        return { provider, storageKey: reference.trim(), playbackMode: 'mp4' };
    }
    if (!/^[A-Za-z0-9_/-]{1,200}$/.test(reference.trim())) throw new Error('Enter an asset ID from your configured secure media provider.');
    return { provider, assetId: reference.trim(), playbackMode: provider === 'hls' ? 'hls' : 'mp4' };
}

// The API validates the URL again and stores it encrypted. Never load a URL in
// an admin WebView to determine its format.
export function smartVideoFormat(value: string, format = 'auto') {
    const raw = value.trim();
    if (raw.length > 8192 || !/^https:\/\/[^/?#]+[/?]/i.test(raw) || /[\\<>]/.test(raw) || Array.from(raw).some(c => c.charCodeAt(0) <= 32 || c.charCodeAt(0) === 127)) return null;
    try {
        const Parser = typeof navigator !== 'undefined' && navigator.product === 'ReactNative'
            ? require('react-native-url-polyfill').URL : URL;
        const u: URL = new Parser(raw);
        const h = u.hostname.toLowerCase();
        if (u.username || u.password || !h.includes('.') || h.endsWith('.') ||
            /(^|\.)(localhost|internal|local|home|lan|arpa)$/.test(h) ||
            !/^[a-z0-9.-]+$/.test(h) || /^\d+\.\d+\.\d+\.\d+$/.test(h) ||
            h.split('.').some(part=>!part || part.startsWith('-') || part.endsWith('-'))) return null;
        if (/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(h)) {
            return format === 'auto' && youtubeVideoId(raw) ? 'YouTube' : null;
        }
        if (/(?:^|\.)(?:youtu\.be|youtube(?:-nocookie)?\.com)\./.test(h) ||
            (u.pathname === '/' && !u.search) ||
            /\.(?:html?|js|css|pdf|jpg|png|svg|zip|exe|apk)$/i.test(u.pathname)) return null;
        const mode = format === 'auto'
            ? /\.m3u8$/i.test(u.pathname) ? 'hls' : /\.mpd$/i.test(u.pathname) ? 'dash' : 'mp4'
            : format;
        return mode === 'hls' ? 'HLS playlist' : mode === 'dash' ? 'DASH · Android only' : 'Direct video';
    } catch { return null; }
}
