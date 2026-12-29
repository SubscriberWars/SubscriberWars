import { json, stat, cleanStats, enc, num } from '../utils.js';

const base = 'https://api.subscriberwars.space';

// ========================================
// INDIVIDUAL VIDEO
// ========================================

async function fetchVideo(id) {
    const [d, dislikes] = await Promise.all([
        json(`${base}/youtube/video/${enc(id)}`),
        fetchDislikes(id)
    ]);

    const video = (d.items || []).find(
        v => String(v.id) === String(id)
    );

    if (!video) {
        throw new Error(`YouTube video not found: ${id}`);
    }

    return {
        ...video,
        estimatedDislikes: dislikes
    };
}

// ========================================
// VIDEO STATISTICS
// ========================================

function videoStats(v, type) {
    return cleanStats([
        stat('Likes', v.statistics?.likeCount),

        stat('Dislikes (estimated)', v.estimatedDislikes),

        stat('Comments', v.statistics?.commentCount),

        ...(type === 'video-estimate'
            ? [
                stat('YouTube displays', v.statistics?.viewCount)
            ]
            : []),

        ...(v.liveStreamingDetails?.concurrentViewers != null
            ? [
                stat(
                    'Live viewers',
                    v.liveStreamingDetails.concurrentViewers
                )
            ]
            : [])
    ]);
}

const videoEstimates = new Map();

function estimateVideoViews(id, statistics) {
    const apiViews = num(statistics?.viewCount);
    const apiLikes = num(statistics?.likeCount);

    if (apiViews === null) return null;

    // Fall back to official views if likes are unavailable
    if (apiLikes === null || apiLikes <= 0) {
        videoEstimates.delete(id);
        return apiViews;
    }

    let state = videoEstimates.get(id);

    // Initialise or reset when official views change
    if (!state || state.apiViews !== apiViews) {
        state = {
            apiViews: apiViews,
            likes: apiLikes,
            estimatedViews: apiViews
        };

        videoEstimates.set(id, state);

        return apiViews;
    }

    // Calculate the current views-to-likes ratio
    const ratio = apiViews / apiLikes;

    // Calculate the change in likes
    const likesChange = apiLikes - state.likes;

    // Estimate additional views
    state.estimatedViews = Math.max(
        apiViews,
        Math.floor(
            state.estimatedViews + ratio * likesChange
        )
    );

    state.apiViews = apiViews;
    state.likes = apiLikes;

    return state.estimatedViews;
}

// ========================================
// DISLIKES
// ========================================

const dislikeCache = new Map();
const dislikeCacheDuration = 60000;

async function fetchDislikes(id) {
    const cached = dislikeCache.get(id);

    // Return cached count if less than 60 seconds old
    if (cached && Date.now() - cached.timestamp < dislikeCacheDuration) {
        return cached.count;
    }

    try {
        const d = await json(
            `https://returnyoutubedislikeapi.com/Votes?videoId=${enc(id)}`
        );

        const count = num(d.dislikes);

        dislikeCache.set(id, {
            count,
            timestamp: Date.now()
        });

        return count;

    } catch (e) {
        console.warn('Unable to retrieve estimated dislikes:', e);

        // Retain the previous count if the API fails
        dislikeCache.set(id, {
            count: cached?.count ?? null,
            timestamp: Date.now()
        });

        return cached?.count ?? null;
    }
}

// ========================================
// INITIAL PROFILE LOAD
// ========================================

export async function load(id, type) {

    // ------------------------------------
    // YouTube Video
    // ------------------------------------

    if (type === 'video' || type === 'video-estimate') {
        const v = await fetchVideo(id);

        const snippet = v.snippet || {};
        const thumbnails = snippet.thumbnails || {};

        return {
            name: snippet.title || id,

            handle: snippet.channelTitle || '',

            avatar:
                thumbnails.maxres?.url ||
                thumbnails.standard?.url ||
                thumbnails.high?.url ||
                thumbnails.medium?.url ||
                thumbnails.default?.url ||
                null,

            banner: null,

            count: type === 'video-estimate'
                ? estimateVideoViews(id, v.statistics)
                : num(v.statistics?.viewCount),

            stats: videoStats(v, type),

            links: [
                {
                    label: 'Watch video',
                    url: `https://www.youtube.com/watch?v=${enc(v.id || id)}`
                },

                ...(snippet.channelId ? [
                    {
                        label: 'View channel',
                        url: `https://www.youtube.com/channel/${enc(snippet.channelId)}`
                    },
                    {
                        label: 'Live subscriber count',
                        url: `/counter.html?platform=youtube&channel=${enc(snippet.channelId)}&type=estimate`
                    }
                ] : [])
            ],

            uploads: null,

            verified: false
        };
    }

    // ------------------------------------
    // YouTube Channel
    // ------------------------------------

    const d = await json(
        `${base}/youtube/channel/${enc(id)}`
    );

    return {
        name: d.title,

        handle: d.slug ? '@' + d.slug : '',

        avatar: d.icon?.replace('s88', 's200'),

        banner: d.banner
            ? d.banner + '=w2560-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj'
            : null,

        count: type === 'estimate'
            ? null
            : num(d.subscriberCount),

        stats: cleanStats([
            stat('Views', d.viewCount),
            stat('Videos', d.videoCount),
            stat('YouTube displays', d.subscriberCount)
        ]),

        links: [
            {
                label: 'View channel',
                url: `https://www.youtube.com/channel/${enc(d.id || id)}`
            },

            ...(d.slug ? [
                {
                    label: 'Social Blade',
                    url: `https://socialblade.com/youtube/handle/${enc(d.slug)}`
                },
                {
                    label: 'Analytics',
                    url: `/analytics/youtube?q=${enc(d.slug)}`
                }
            ] : [])
        ],

        uploads: d.uploads,

        verified: false
    };
}

// ========================================
// PERIODIC STATISTICS REFRESH
// ========================================

export async function refresh(id, type) {

    // ------------------------------------
    // YouTube Video
    // ------------------------------------

    if (type === 'video' || type === 'video-estimate') {
        const v = await fetchVideo(id);

        return {
            count: type === 'video-estimate'
                ? estimateVideoViews(id, v.statistics)
                : num(v.statistics?.viewCount),

            stats: videoStats(v, type)
        };
    }

    // ------------------------------------
    // YouTube Estimated Subscriber Count
    // ------------------------------------

    if (type === 'estimate') {
        const d = await json(
            `${base}/youtube/estimate/${enc(id)}`
        );

        return {
            count: num(d.estSubCount),

            stats: cleanStats([
                stat('Views', d.estViewCount),
                stat('YouTube displays', d.apiSubCount)
            ])
        };
    }

    // ------------------------------------
    // NextCounts
    // ------------------------------------

    if (type === 'next') {
        const d = await json(
            `${base}/next/youtube/channel/${enc(id)}`
        );

        return {
            count: num(d.subscribersCount),

            stats: cleanStats([
                stat('Views', d.totalViews),
                stat('Videos', d.videosCount)
            ])
        };
    }

    // ------------------------------------
    // Official YouTube API
    // ------------------------------------

    const d = await json(
        `${base}/youtube/channel/${enc(id)}`
    );

    return {
        count: num(d.subscriberCount),

        stats: cleanStats([
            stat('Views', d.viewCount),
            stat('Videos', d.videoCount),
            stat('YouTube displays', d.subscriberCount)
        ])
    };
}

// ========================================
// RECENT CHANNEL UPLOADS
// ========================================

export async function videos(profile) {
    if (!profile.uploads) return [];

    const playlist = await json(
        `${base}/youtube/playlist/${enc(profile.uploads)}`
    );

    const ids = (playlist.items || [])
        .map(x => x.contentDetails?.videoId)
        .filter(Boolean)
        .slice(0, 10);

    if (!ids.length) return [];

    const d = await json(
        `${base}/youtube/video/${ids.join(',')},`
    );

    return (d.items || []).map(v => ({
        date: v.snippet?.publishedAt?.slice(0, 10),

        title: v.snippet?.title,

        thumbnail: v.snippet?.thumbnails?.medium?.url,

        views: v.statistics?.viewCount,

        likes: v.statistics?.likeCount,

        comments: v.statistics?.commentCount,

        url: `https://www.youtube.com/watch?v=${enc(v.id)}`
    }));
}