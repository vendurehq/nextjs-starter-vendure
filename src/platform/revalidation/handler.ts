import {revalidateTag} from 'next/cache';
import {NextRequest, NextResponse} from 'next/server';
import {routing} from '@/platform/i18n/routing';

// Order matters: `collection-meta-` must precede `collection-` so the meta
// pattern isn't shadowed by the broader collection pattern.
const TAG_RULES: ReadonlyArray<string | RegExp> = [
    'collections',
    'countries',
    'featured',
    /^collection-meta-.+$/,
    /^footer$/,
    /^navbar-collections$/,
    /^mobile-nav$/,
    /^product-.+$/,
    /^collection-.+$/,
    /^related-products-.+$/,
];

// Tags of language-independent data, which are stored without a locale suffix
const GLOBAL_TAGS: ReadonlySet<string> = new Set(['channel']);

const MAX_TAGS_PER_REQUEST = 100;

function isKnownTag(tag: string): boolean {
    return TAG_RULES.some(match => typeof match === 'string' ? match === tag : match.test(tag));
}

export async function POST(request: NextRequest) {
    // Verify the secret token
    const authHeader = request.headers.get('authorization');
    const expectedToken = process.env.REVALIDATION_SECRET;

    if (!expectedToken) {
        console.error('REVALIDATION_SECRET environment variable not set');
        return NextResponse.json(
            {error: 'Server configuration error'},
            {status: 500}
        );
    }

    if (authHeader !== `Bearer ${expectedToken}`) {
        return NextResponse.json(
            {error: 'Unauthorized'},
            {status: 401}
        );
    }

    try {
        const body = await request.json();
        const {tags} = body;

        if (!tags || !Array.isArray(tags) || tags.length === 0) {
            return NextResponse.json(
                {error: 'Missing or invalid "tags" array in request body'},
                {status: 400}
            );
        }

        if (tags.length > MAX_TAGS_PER_REQUEST) {
            return NextResponse.json(
                {error: `Too many tags (max ${MAX_TAGS_PER_REQUEST})`},
                {status: 400}
            );
        }

        const results: {tag: string; success: boolean; error?: string}[] = [];

        for (const tag of tags) {
            if (typeof tag !== 'string') {
                results.push({tag: String(tag), success: false, error: 'Invalid tag type'});
                continue;
            }

            if (!GLOBAL_TAGS.has(tag) && !isKnownTag(tag)) {
                results.push({tag, success: false, error: 'Unknown tag'});
                continue;
            }

            // Other cache tags are stored once per locale
            const expanded = GLOBAL_TAGS.has(tag) ? [tag] : routing.locales.map(locale => `${tag}-${locale}`);

            for (const fullTag of expanded) {
                try {
                    revalidateTag(fullTag, {expire: 0});
                    results.push({tag: fullTag, success: true});
                } catch {
                    results.push({tag: fullTag, success: false, error: 'Revalidation failed'});
                }
            }
        }

        const allSuccessful = results.every(r => r.success);

        return NextResponse.json(
            {
                revalidated: allSuccessful,
                results,
                timestamp: Date.now(),
            },
            {status: allSuccessful ? 200 : 207} // 207 = Multi-Status
        );
    } catch {
        return NextResponse.json(
            {error: 'Invalid JSON body'},
            {status: 400}
        );
    }
}
