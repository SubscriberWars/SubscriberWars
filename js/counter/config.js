export const config = {
    youtube: {
        label: 'YouTube',
        accent: '#f00000',
        unit: 'Subscribers',
        interval: 2000,
        counterParam: 'channel',
        showVideos: true,

        modes: {
            estimate: {
                unit: 'Subscribers',
                interval: 2000
            },
            api: {
                unit: 'Subscribers',
                interval: 2000
            },
            next: {
                unit: 'Subscribers',
                interval: 2000
            },
            video: {
                unit: 'Views',
                interval: 10000,
                counterParam: 'video',
                showVideos: false
            },

            'video-estimate': {
                unit: 'Views (estimated)',
                interval: 2000,
                counterParam: 'video',
                showVideos: false
            }
        }
    },
    tiktok: {
        label: 'TikTok',
        accent: '#00c9c9',
        unit: 'Followers',
        interval: 10000
    },
    instagram: {
        label: 'Instagram',
        accent: '#e1306c',
        unit: 'Followers',
        interval: 10000
    },
    twitch: {
        label: 'Twitch',
        accent: '#9146ff',
        unit: 'Followers',
        interval: 10000
    },
    kick: {
        label: 'Kick',
        accent: '#53fc18',
        unit: 'Followers',
        interval: 10000
    },
    x: {
        label: 'X',
        accent: '#777777',
        unit: 'Followers',
        interval: 10000
    },
    truemaple: {
        label: 'True Maple',
        accent: '#5548ef',
        unit: 'Followers',
        interval: 10000
    },
    bluesky: {
        label: 'BlueSky',
        accent: '#007bff',
        unit: 'Followers',
        interval: 10000
    },
    club: {
        label: 'Club',
        accent: '#6366F1',
        unit: 'Followers',
        interval: 10000
    },
    vidstur: {
        label: 'Vidstur',
        accent: '#0380e0',
        unit: 'Subscribers',
        interval: 10000
    },
    pickax: {
        label: 'Pickax',
        accent: '#00fffb',
        unit: 'Followers',
        interval: 10000
    }
};

export function getConfig(platform, mode) {
    if (!Object.hasOwn(config, platform)) return null;

    const cfg = config[platform];

    return {
        counterParam: 'channel',
        showVideos: true,
        ...cfg,
        ...(cfg.modes?.[mode] || {})
    };
}