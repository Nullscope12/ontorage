import { safeFetch, readBodyWithLimit, isProxyAllowedUrl } from './urlSafety.mjs';

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html = '') {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
  ).trim();
}

function computeAspectRatio(w, h, fallback = '16:9') {
  const nw = Number(w);
  const nh = Number(h);
  if (!nw || !nh || nw <= 0 || nh <= 0) return fallback;
  const ratio = nw / nh;
  if (ratio < 0.72) return '9:16';
  if (ratio < 0.92) return '4:5';
  if (ratio <= 1.12) return '1:1';
  if (ratio <= 1.48) return '4:3';
  return '16:9';
}

function parseYoutubeTimestamp(parsed) {
  const raw = parsed.searchParams.get('t') || parsed.searchParams.get('start') || '';
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  let total = 0;
  const h = raw.match(/(\d+)h/i);
  const m = raw.match(/(\d+)m/i);
  const s = raw.match(/(\d+)s/i);
  if (h) total += Number(h[1]) * 3600;
  if (m) total += Number(m[1]) * 60;
  if (s) total += Number(s[1]);
  return total;
}

function extractMetaTag(html, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`, 'i'),
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) return decodeHtmlEntities(match[1].trim());
  }
  return '';
}

function makeProxyUrl(rawUrl) {
  if (!rawUrl || !isProxyAllowedUrl(rawUrl)) return rawUrl || '';
  return `/api/media-proxy?url=${encodeURIComponent(rawUrl)}`;
}

async function resolveXPost(parsed, rawUrl) {
  const match = parsed.pathname.match(/^(?:\/([A-Za-z0-9_]+))?\/status(?:es)?\/(\d+)/i);
  if (!match) return null;
  const handle = match[1] && match[1] !== 'i' ? match[1] : 'i';
  const tweetId = match[2];
  const canonicalUrl = `https://x.com/${handle}/status/${tweetId}`;
  const iframeEmbedUrl = `https://platform.twitter.com/embed/Tweet.html?id=${tweetId}&dnt=true&lang=en`;

  const base = {
    url: rawUrl,
    canonicalUrl,
    platform: 'x',
    embedId: tweetId,
    embedUrl: iframeEmbedUrl,
    title: '',
    authorName: '',
    authorHandle: handle === 'i' ? '' : `@${handle}`,
    authorAvatar: '',
    textContent: '',
    thumbnailUrl: '',
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: '16:9',
    durationSec: null,
    stats: {},
    resolverMode: 'iframe',
    meta: { source: 'fallback' },
  };

  // Tier 1: FxTwitter JSON API (returns direct MP4 URLs, images, author, stats, quotes)
  try {
    const fxApi = `https://api.fxtwitter.com/${handle}/status/${tweetId}`;
    const { res } = await safeFetch(fxApi, {
      timeoutMs: 8500,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      const tweet = json?.tweet;
      if (tweet) {
        const author = tweet.author || {};
        const videos = tweet.media?.videos || [];
        const photos = tweet.media?.photos || [];
        const mediaUrls = [];

        let primaryVideo = '';
        let primaryThumb = '';
        let aspectRatio = '16:9';
        let durationSec = null;

        if (videos.length > 0) {
          const pickBestMp4 = (vidObj) => {
            const list = [...(vidObj.variants || []), ...(vidObj.formats || [])].filter(
              (f) => f && f.url && (f.container === 'mp4' || (f.content_type || '').includes('mp4'))
            );
            if (!list.length) return vidObj.url || '';
            const sorted = list.sort((a, b) => (a.bitrate || 0) - (b.bitrate || 0));
            // Prefer crisp 720p-like MP4 (<= 3.5 Mbps) for instant startup; fallback to highest <= 11 Mbps or first mp4
            const ideal = sorted.filter((f) => (f.bitrate || 0) > 0 && (f.bitrate || 0) <= 3_500_000).pop();
            if (ideal) return ideal.url;
            const hd = sorted.filter((f) => (f.bitrate || 0) > 0 && (f.bitrate || 0) <= 11_000_000).pop();
            if (hd) return hd.url;
            return sorted[sorted.length - 1]?.url || vidObj.url || '';
          };
          const vid = videos[0];
          const mp4Url = pickBestMp4(vid);
          primaryVideo = mp4Url;
          primaryThumb = vid.thumbnail_url || '';
          aspectRatio = computeAspectRatio(vid.width, vid.height, '16:9');
          durationSec = vid.duration ? Number(vid.duration) : null;
          for (const v of videos) {
            const bestUrl = pickBestMp4(v);
            mediaUrls.push({
              type: v.type === 'gif' ? 'gif' : 'video',
              url: bestUrl,
              proxyUrl: makeProxyUrl(bestUrl),
              thumbnailUrl: v.thumbnail_url || '',
              width: v.width || null,
              height: v.height || null,
              durationSec: v.duration ? Number(v.duration) : null,
            });
          }
        }

        for (const p of photos) {
          if (!primaryThumb) primaryThumb = p.url || '';
          mediaUrls.push({
            type: 'image',
            url: p.url,
            proxyUrl: makeProxyUrl(p.url),
            width: p.width || null,
            height: p.height || null,
          });
        }

        if (videos.length === 0 && photos.length > 0) {
          aspectRatio = computeAspectRatio(photos[0].width, photos[0].height, '16:9');
        }

        const expandTweetLinks = (rawText, tweetObj) => {
          let out = (rawText || '').trim();
          const facets = tweetObj?.raw_text?.facets;
          if (Array.isArray(facets)) {
            for (const f of facets) {
              if (f?.type === 'url' && f.original && (f.replacement || f.display)) {
                out = out.split(f.original).join(f.replacement || f.display);
              }
            }
          }
          return out;
        };

        const text = expandTweetLinks(tweet.text, tweet);
        const quoted = tweet.quote
          ? {
              authorName: tweet.quote.author?.name || '',
              authorHandle: tweet.quote.author?.screen_name
                ? `@${tweet.quote.author.screen_name}`
                : '',
              text: expandTweetLinks(tweet.quote.text, tweet.quote),
              url: tweet.quote.url || '',
              thumbnailUrl:
                tweet.quote.media?.videos?.[0]?.thumbnail_url ||
                tweet.quote.media?.photos?.[0]?.url ||
                '',
            }
          : null;

        return {
          ...base,
          canonicalUrl: tweet.url || canonicalUrl,
          title: text ? text.slice(0, 90) + (text.length > 90 ? '…' : '') : `Post by ${author.name || author.screen_name || 'X user'}`,
          authorName: author.name || '',
          authorHandle: author.screen_name ? `@${author.screen_name}` : base.authorHandle,
          authorAvatar: author.avatar_url || '',
          textContent: text,
          thumbnailUrl: primaryThumb,
          videoUrl: primaryVideo,
          mediaUrls,
          aspectRatio,
          durationSec,
          stats: {
            likes: tweet.likes ?? null,
            retweets: tweet.retweets ?? null,
            replies: tweet.replies ?? null,
            views: tweet.views ?? null,
            bookmarks: tweet.bookmarks ?? null,
            publishedAt: tweet.created_at || null,
          },
          resolverMode: primaryVideo ? 'direct' : photos.length > 0 ? 'direct' : 'direct',
          meta: {
            source: 'fxtwitter',
            hasVideo: Boolean(primaryVideo),
            isGif: videos[0]?.type === 'gif',
            quotedPost: quoted,
            proxyVideoUrl: primaryVideo ? makeProxyUrl(primaryVideo) : '',
            proxyThumbUrl: primaryThumb ? makeProxyUrl(primaryThumb) : '',
          },
        };
      }
    }
  } catch {
    // Fall through to vxtwitter
  }

  // Tier 2: VxTwitter JSON API
  try {
    const vxApi = `https://api.vxtwitter.com/${handle}/status/${tweetId}`;
    const { res } = await safeFetch(vxApi, {
      timeoutMs: 8000,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      const extended = Array.isArray(data?.media_extended) ? data.media_extended : [];
      const firstVid = extended.find((m) => m.type === 'video' || m.type === 'gif');
      const mediaUrls = extended.map((m) => ({
        type: m.type === 'gif' ? 'gif' : m.type === 'video' ? 'video' : 'image',
        url: m.url,
        proxyUrl: makeProxyUrl(m.url),
        thumbnailUrl: m.thumbnail_url || '',
        width: m.size?.width || null,
        height: m.size?.height || null,
        durationSec: m.duration_millis ? m.duration_millis / 1000 : null,
      }));
      const primaryVideo = firstVid?.url || '';
      const primaryThumb = firstVid?.thumbnail_url || extended[0]?.thumbnail_url || extended[0]?.url || '';
      const text = (data?.text || '').trim();
      const aspectRatio = firstVid?.size
        ? computeAspectRatio(firstVid.size.width, firstVid.size.height, '16:9')
        : '16:9';

      return {
        ...base,
        title: text ? text.slice(0, 90) + (text.length > 90 ? '…' : '') : `Post by ${data.user_name || data.user_screen_name || 'X user'}`,
        authorName: data.user_name || '',
        authorHandle: data.user_screen_name ? `@${data.user_screen_name}` : base.authorHandle,
        authorAvatar: data.user_profile_image_url || '',
        textContent: text,
        thumbnailUrl: primaryThumb,
        videoUrl: primaryVideo,
        mediaUrls,
        aspectRatio,
        durationSec: firstVid?.duration_millis ? firstVid.duration_millis / 1000 : null,
        stats: {
          likes: data.likes ?? null,
          retweets: data.retweets ?? null,
          replies: data.replies ?? null,
          publishedAt: data.date || null,
        },
        resolverMode: 'direct',
        meta: {
          source: 'vxtwitter',
          hasVideo: Boolean(primaryVideo),
          proxyVideoUrl: primaryVideo ? makeProxyUrl(primaryVideo) : '',
          proxyThumbUrl: primaryThumb ? makeProxyUrl(primaryThumb) : '',
        },
      };
    }
  } catch {
    // Fall through to official X oEmbed
  }

  // Tier 3: Official publish.twitter.com oEmbed
  try {
    const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(canonicalUrl)}&omit_script=true&dnt=true`;
    const { res } = await safeFetch(oembedUrl, { timeoutMs: 7000 });
    if (res.ok) {
      const data = await res.json();
      const plain = stripTags(data.html || '');
      return {
        ...base,
        title: plain ? plain.slice(0, 90) + (plain.length > 90 ? '…' : '') : `Post by ${data.author_name || 'X user'}`,
        authorName: data.author_name || '',
        textContent: plain,
        resolverMode: 'iframe',
        meta: { source: 'oembed' },
      };
    }
  } catch {
    // Fall through to basic iframe embed
  }

  return {
    ...base,
    title: `X Post #${tweetId.slice(-6)}`,
    resolverMode: 'iframe',
    meta: { source: 'iframe-only' },
  };
}

async function resolveYouTube(parsed, rawUrl) {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  let videoId = '';
  let isShort = false;

  if (host === 'youtu.be') {
    videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (parsed.pathname.startsWith('/shorts/')) {
    videoId = parsed.pathname.split('/')[2] || '';
    isShort = true;
  } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/live/')) {
    videoId = parsed.pathname.split('/')[2] || '';
  } else {
    videoId = parsed.searchParams.get('v') || '';
  }

  if (!videoId || !/^[A-Za-z0-9_-]{6,15}$/.test(videoId)) return null;
  const startAt = parseYoutubeTimestamp(parsed);
  const watchUrl = isShort
    ? `https://www.youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1${
    startAt ? `&start=${startAt}` : ''
  }`;
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  let title = 'YouTube Video';
  let authorName = '';
  let thumbnailUrl = fallbackThumb;

  try {
    const oembed = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const { res } = await safeFetch(oembed, { timeoutMs: 7000 });
    if (res.ok) {
      const data = await res.json();
      title = data.title || title;
      authorName = data.author_name || '';
      thumbnailUrl = data.thumbnail_url || fallbackThumb;
    }
  } catch {
    // keep defaults
  }

  return {
    url: rawUrl,
    canonicalUrl: watchUrl,
    platform: 'youtube',
    embedId: videoId,
    embedUrl,
    title,
    authorName,
    authorHandle: '',
    authorAvatar: '',
    textContent: '',
    thumbnailUrl,
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: isShort ? '9:16' : '16:9',
    durationSec: null,
    stats: {},
    resolverMode: 'iframe',
    meta: { startAt, isShort, source: 'youtube-oembed' },
  };
}

async function resolveTikTok(parsed, rawUrl) {
  let targetUrl = rawUrl;
  let targetParsed = parsed;

  if (parsed.hostname.includes('vm.tiktok.com') || parsed.hostname.includes('vt.tiktok.com')) {
    try {
      const { finalUrl } = await safeFetch(rawUrl, { method: 'GET', timeoutMs: 7000 });
      targetUrl = finalUrl;
      targetParsed = new URL(finalUrl);
    } catch {
      // continue with original
    }
  }

  const match = targetParsed.pathname.match(/\/video\/(\d+)/);
  const handleMatch = targetParsed.pathname.match(/\/(@[^/]+)/);
  const videoId = match?.[1] || '';

  let title = 'TikTok Video';
  let authorName = '';
  let authorHandle = handleMatch?.[1] || '';
  let thumbnailUrl = '';

  try {
    const oembed = `https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`;
    const { res } = await safeFetch(oembed, { timeoutMs: 7000 });
    if (res.ok) {
      const data = await res.json();
      title = data.title || title;
      authorName = data.author_name || '';
      authorHandle = data.author_unique_id ? `@${data.author_unique_id}` : authorHandle;
      thumbnailUrl = data.thumbnail_url || '';
    }
  } catch {
    // ignore
  }

  if (!videoId && !thumbnailUrl) return null;

  return {
    url: rawUrl,
    canonicalUrl: targetUrl,
    platform: 'tiktok',
    embedId: videoId,
    embedUrl: videoId ? `https://www.tiktok.com/embed/v2/${videoId}` : '',
    title,
    authorName,
    authorHandle,
    authorAvatar: '',
    textContent: title !== 'TikTok Video' ? title : '',
    thumbnailUrl,
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: '9:16',
    durationSec: null,
    stats: {},
    resolverMode: videoId ? 'iframe' : 'card',
    meta: { source: 'tiktok-oembed' },
  };
}

async function resolveInstagram(parsed, rawUrl) {
  const match = parsed.pathname.match(/\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const type = rawType === 'reels' ? 'reel' : rawType;
  const code = match[2];
  const canonicalUrl = `https://www.instagram.com/${type}/${code}/`;
  const embedUrl = `https://www.instagram.com/${type}/${code}/embed/captioned/`;

  let title = type === 'reel' ? 'Instagram Reel' : 'Instagram Post';
  let thumbnailUrl = '';
  let textContent = '';

  try {
    const { res } = await safeFetch(canonicalUrl, { timeoutMs: 6500 });
    if (res.ok) {
      const html = await readBodyWithLimit(res, 400_000);
      const ogTitle = extractMetaTag(html, 'og:title');
      const ogDesc = extractMetaTag(html, 'og:description');
      const ogImg = extractMetaTag(html, 'og:image');
      if (ogTitle && !ogTitle.toLowerCase().includes('login')) title = ogTitle;
      if (ogDesc && !ogDesc.toLowerCase().includes('log in')) textContent = ogDesc;
      if (ogImg) thumbnailUrl = ogImg;
    }
  } catch {
    // Instagram frequently blocks anonymous fetches; iframe still works
  }

  return {
    url: rawUrl,
    canonicalUrl,
    platform: 'instagram',
    embedId: code,
    embedUrl,
    title,
    authorName: '',
    authorHandle: '',
    authorAvatar: '',
    textContent,
    thumbnailUrl,
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: type === 'reel' ? '9:16' : '4:5',
    durationSec: null,
    stats: {},
    resolverMode: 'iframe',
    meta: { type, source: 'instagram-embed' },
  };
}

async function resolveReddit(parsed, rawUrl) {
  let targetUrl = rawUrl;
  let targetParsed = parsed;

  if (parsed.hostname.includes('redd.it') || parsed.pathname.includes('/s/')) {
    try {
      const { finalUrl } = await safeFetch(rawUrl, { timeoutMs: 7500 });
      targetUrl = finalUrl;
      targetParsed = new URL(finalUrl);
    } catch {
      // ignore
    }
  }

  const match = targetParsed.pathname.match(/\/r\/([^/]+)\/comments\/([a-z0-9]+)/i);
  const sub = match?.[1] || '';
  const postId = match?.[2] || '';
  const cleanPath = sub && postId ? `/r/${sub}/comments/${postId}/` : targetParsed.pathname;
  const canonicalUrl = `https://www.reddit.com${cleanPath}`;
  const embedUrl =
    sub && postId
      ? `https://embed.reddit.com/r/${sub}/comments/${postId}/?embed=true&ref_source=embed&showmedia=true`
      : '';

  let title = sub ? `Reddit post in r/${sub}` : 'Reddit Post';
  let authorHandle = '';
  let textContent = '';
  let thumbnailUrl = '';
  let videoUrl = '';
  let aspectRatio = '16:9';
  let stats = {};
  let hasSeparateAudio = false;

  if (sub && postId) {
    try {
      const jsonUrl = `${canonicalUrl}.json?raw_json=1`;
      const { res } = await safeFetch(jsonUrl, {
        timeoutMs: 7500,
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const arr = await res.json();
        const post = arr?.[0]?.data?.children?.[0]?.data;
        if (post) {
          title = post.title || title;
          authorHandle = post.author ? `u/${post.author}` : '';
          textContent = (post.selftext || '').slice(0, 600);
          stats = {
            likes: post.score ?? null,
            replies: post.num_comments ?? null,
            subreddit: `r/${post.subreddit || sub}`,
          };
          const redditVid = post.secure_media?.reddit_video || post.media?.reddit_video;
          if (redditVid?.fallback_url) {
            videoUrl = redditVid.fallback_url;
            hasSeparateAudio = !redditVid.is_gif;
            aspectRatio = computeAspectRatio(redditVid.width, redditVid.height, '16:9');
          }
          const previewImg = post.preview?.images?.[0]?.source?.url;
          if (previewImg) thumbnailUrl = previewImg;
          else if (post.thumbnail && post.thumbnail.startsWith('http')) thumbnailUrl = post.thumbnail;
        }
      }
    } catch {
      // fallback to embed iframe
    }
  }

  return {
    url: rawUrl,
    canonicalUrl,
    platform: 'reddit',
    embedId: postId,
    embedUrl,
    title,
    authorName: sub ? `r/${sub}` : 'Reddit',
    authorHandle,
    authorAvatar: '',
    textContent,
    thumbnailUrl,
    videoUrl,
    mediaUrls: [],
    aspectRatio,
    durationSec: null,
    stats,
    resolverMode: embedUrl ? 'iframe' : videoUrl ? 'direct' : 'card',
    meta: {
      source: 'reddit',
      hasSeparateAudio,
      proxyVideoUrl: videoUrl ? makeProxyUrl(videoUrl) : '',
    },
  };
}

async function resolveBluesky(parsed, rawUrl) {
  const match = parsed.pathname.match(/^\/profile\/([^/]+)\/post\/([A-Za-z0-9]+)/i);
  if (!match) return null;
  const actor = match[1];
  const rkey = match[2];
  const canonicalUrl = `https://bsky.app/profile/${actor}/post/${rkey}`;

  try {
    const api = `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(
      `at://${actor}/app.bsky.feed.post/${rkey}`
    )}&depth=0`;
    const { res } = await safeFetch(api, {
      timeoutMs: 8000,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      const post = json?.thread?.post;
      if (post) {
        const record = post.record || {};
        const author = post.author || {};
        const embed = post.embed || {};
        const mediaUrls = [];
        let thumbnailUrl = '';
        let videoUrl = '';
        let aspectRatio = '16:9';

        if (embed.playlist) {
          videoUrl = embed.playlist;
          thumbnailUrl = embed.thumbnail || '';
          aspectRatio = computeAspectRatio(embed.aspectRatio?.width, embed.aspectRatio?.height, '16:9');
        } else if (embed.media?.playlist) {
          videoUrl = embed.media.playlist;
          thumbnailUrl = embed.media.thumbnail || '';
          aspectRatio = computeAspectRatio(
            embed.media.aspectRatio?.width,
            embed.media.aspectRatio?.height,
            '16:9'
          );
        }

        const images = embed.images || embed.media?.images || [];
        for (const img of images) {
          if (!thumbnailUrl) thumbnailUrl = img.fullsize || img.thumb || '';
          mediaUrls.push({
            type: 'image',
            url: img.fullsize || img.thumb,
            proxyUrl: makeProxyUrl(img.fullsize || img.thumb),
          });
        }

        const text = (record.text || '').trim();
        const did = author.did || actor;
        return {
          url: rawUrl,
          canonicalUrl,
          platform: 'bluesky',
          embedId: rkey,
          embedUrl: `https://embed.bsky.app/embed/${did}/app.bsky.feed.post/${rkey}`,
          title: text ? text.slice(0, 90) + (text.length > 90 ? '…' : '') : `Bluesky post by ${author.displayName || actor}`,
          authorName: author.displayName || actor,
          authorHandle: author.handle ? `@${author.handle}` : `@${actor}`,
          authorAvatar: author.avatar || '',
          textContent: text,
          thumbnailUrl,
          videoUrl,
          mediaUrls,
          aspectRatio,
          durationSec: null,
          stats: {
            likes: post.likeCount ?? null,
            retweets: post.repostCount ?? null,
            replies: post.replyCount ?? null,
            publishedAt: record.createdAt || null,
          },
          resolverMode: embed.playlist || embed.media?.playlist ? 'iframe' : 'direct',
          meta: {
            source: 'bluesky-api',
            isHls: Boolean(videoUrl && videoUrl.includes('.m3u8')),
            did,
          },
        };
      }
    }
  } catch {
    // fallback below
  }

  return {
    url: rawUrl,
    canonicalUrl,
    platform: 'bluesky',
    embedId: rkey,
    embedUrl: `https://embed.bsky.app/embed/${actor}/app.bsky.feed.post/${rkey}`,
    title: `Bluesky post by @${actor}`,
    authorName: actor,
    authorHandle: `@${actor}`,
    authorAvatar: '',
    textContent: '',
    thumbnailUrl: '',
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: '16:9',
    durationSec: null,
    stats: {},
    resolverMode: 'iframe',
    meta: { source: 'bluesky-embed' },
  };
}

async function resolveThreads(parsed, rawUrl) {
  const match = parsed.pathname.match(/^\/@([^/]+)\/post\/([A-Za-z0-9_-]+)/i);
  if (!match) return null;
  const user = match[1];
  const code = match[2];
  const canonicalUrl = `https://www.threads.net/@${user}/post/${code}`;
  return {
    url: rawUrl,
    canonicalUrl,
    platform: 'threads',
    embedId: code,
    embedUrl: `${canonicalUrl}/embed`,
    title: `Threads post by @${user}`,
    authorName: user,
    authorHandle: `@${user}`,
    authorAvatar: '',
    textContent: '',
    thumbnailUrl: '',
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: '4:5',
    durationSec: null,
    stats: {},
    resolverMode: 'iframe',
    meta: { source: 'threads-embed' },
  };
}

async function resolveVimeo(parsed, rawUrl) {
  const match = parsed.pathname.match(/\/(?:video\/)?(\d+)/);
  if (!match) return null;
  const videoId = match[1];
  const canonicalUrl = `https://vimeo.com/${videoId}`;
  let title = 'Vimeo Video';
  let authorName = '';
  let thumbnailUrl = '';
  let durationSec = null;
  let aspectRatio = '16:9';

  try {
    const oembed = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(canonicalUrl)}`;
    const { res } = await safeFetch(oembed, { timeoutMs: 7000 });
    if (res.ok) {
      const data = await res.json();
      title = data.title || title;
      authorName = data.author_name || '';
      thumbnailUrl = data.thumbnail_url || '';
      durationSec = data.duration ? Number(data.duration) : null;
      aspectRatio = computeAspectRatio(data.width, data.height, '16:9');
    }
  } catch {
    // keep defaults
  }

  return {
    url: rawUrl,
    canonicalUrl,
    platform: 'vimeo',
    embedId: videoId,
    embedUrl: `https://player.vimeo.com/video/${videoId}?title=0&byline=0&portrait=0`,
    title,
    authorName,
    authorHandle: '',
    authorAvatar: '',
    textContent: '',
    thumbnailUrl,
    videoUrl: '',
    mediaUrls: [],
    aspectRatio,
    durationSec,
    stats: {},
    resolverMode: 'iframe',
    meta: { source: 'vimeo-oembed' },
  };
}

async function resolveLoom(parsed, rawUrl) {
  const match = parsed.pathname.match(/\/(?:share|embed)\/([a-f0-9-]+)/i);
  if (!match) return null;
  const id = match[1];
  let title = 'Loom Video';
  let thumbnailUrl = '';
  let durationSec = null;

  try {
    const oembed = `https://www.loom.com/v1/oembed?url=${encodeURIComponent(`https://www.loom.com/share/${id}`)}`;
    const { res } = await safeFetch(oembed, { timeoutMs: 7000 });
    if (res.ok) {
      const data = await res.json();
      title = data.title || title;
      thumbnailUrl = data.thumbnail_url || '';
      durationSec = data.duration ? Number(data.duration) : null;
    }
  } catch {
    // ignore
  }

  return {
    url: rawUrl,
    canonicalUrl: `https://www.loom.com/share/${id}`,
    platform: 'loom',
    embedId: id,
    embedUrl: `https://www.loom.com/embed/${id}`,
    title,
    authorName: '',
    authorHandle: '',
    authorAvatar: '',
    textContent: '',
    thumbnailUrl,
    videoUrl: '',
    mediaUrls: [],
    aspectRatio: '16:9',
    durationSec,
    stats: {},
    resolverMode: 'iframe',
    meta: { source: 'loom-oembed' },
  };
}

function resolveTwitch(parsed, rawUrl) {
  const host = parsed.hostname.toLowerCase();
  if (host === 'clips.twitch.tv') {
    const slug = parsed.pathname.split('/').filter(Boolean)[0];
    if (!slug) return null;
    return {
      url: rawUrl,
      canonicalUrl: rawUrl,
      platform: 'twitch',
      embedId: slug,
      embedUrl: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(slug)}&autoplay=false`,
      title: `Twitch Clip: ${slug}`,
      authorName: 'Twitch',
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: '',
      videoUrl: '',
      mediaUrls: [],
      aspectRatio: '16:9',
      durationSec: null,
      stats: {},
      resolverMode: 'iframe',
      meta: { isClip: true, source: 'twitch' },
    };
  }
  const vidMatch = parsed.pathname.match(/\/videos\/(\d+)/);
  if (vidMatch) {
    return {
      url: rawUrl,
      canonicalUrl: rawUrl,
      platform: 'twitch',
      embedId: vidMatch[1],
      embedUrl: `https://player.twitch.tv/?video=${vidMatch[1]}&autoplay=false`,
      title: `Twitch Video #${vidMatch[1]}`,
      authorName: 'Twitch',
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: '',
      videoUrl: '',
      mediaUrls: [],
      aspectRatio: '16:9',
      durationSec: null,
      stats: {},
      resolverMode: 'iframe',
      meta: { isClip: false, source: 'twitch' },
    };
  }
  return null;
}

function resolveDirectMedia(parsed, rawUrl) {
  const path = parsed.pathname.toLowerCase();
  const filename = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || parsed.hostname);

  if (/\.(mp4|webm|mov|m4v|ogv)(\?|$)/.test(path)) {
    return {
      url: rawUrl,
      canonicalUrl: rawUrl,
      platform: 'direct_video',
      embedId: '',
      embedUrl: '',
      title: filename,
      authorName: parsed.hostname.replace(/^www\./, ''),
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: '',
      videoUrl: rawUrl,
      mediaUrls: [],
      aspectRatio: '16:9',
      durationSec: null,
      stats: {},
      resolverMode: 'direct',
      meta: { source: 'direct-video', proxyVideoUrl: makeProxyUrl(rawUrl) },
    };
  }

  if (/\.(mp3|wav|m4a|ogg|aac|flac)(\?|$)/.test(path)) {
    return {
      url: rawUrl,
      canonicalUrl: rawUrl,
      platform: 'direct_audio',
      embedId: '',
      embedUrl: '',
      title: filename,
      authorName: parsed.hostname.replace(/^www\./, ''),
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: '',
      videoUrl: rawUrl,
      mediaUrls: [],
      aspectRatio: '16:9',
      durationSec: null,
      stats: {},
      resolverMode: 'direct',
      meta: { source: 'direct-audio' },
    };
  }

  if (/\.(png|jpe?g|webp|gif|avif)(\?|$)/.test(path)) {
    return {
      url: rawUrl,
      canonicalUrl: rawUrl,
      platform: 'direct_image',
      embedId: '',
      embedUrl: '',
      title: filename,
      authorName: parsed.hostname.replace(/^www\./, ''),
      authorHandle: '',
      authorAvatar: '',
      textContent: '',
      thumbnailUrl: rawUrl,
      videoUrl: '',
      mediaUrls: [{ type: 'image', url: rawUrl, proxyUrl: makeProxyUrl(rawUrl) }],
      aspectRatio: '16:9',
      durationSec: null,
      stats: {},
      resolverMode: 'direct',
      meta: { source: 'direct-image' },
    };
  }

  return null;
}

async function resolveGenericWeb(parsed, rawUrl) {
  const site = parsed.hostname.replace(/^www\./, '');
  let title = site;
  let description = '';
  let thumbnailUrl = '';
  let videoUrl = '';
  let siteName = site;
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=64`;

  try {
    const { res, finalUrl } = await safeFetch(rawUrl, {
      timeoutMs: 8000,
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.startsWith('video/')) {
      return {
        url: rawUrl,
        canonicalUrl: finalUrl,
        platform: 'direct_video',
        embedId: '',
        embedUrl: '',
        title: site,
        authorName: site,
        authorHandle: '',
        authorAvatar: '',
        textContent: '',
        thumbnailUrl: '',
        videoUrl: finalUrl,
        mediaUrls: [],
        aspectRatio: '16:9',
        durationSec: null,
        stats: {},
        resolverMode: 'direct',
        meta: { source: 'content-type-video' },
      };
    }

    if (res.ok && contentType.includes('text/html')) {
      const html = await readBodyWithLimit(res, 500_000);
      const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      title =
        extractMetaTag(html, 'og:title') ||
        extractMetaTag(html, 'twitter:title') ||
        (titleTag ? decodeHtmlEntities(titleTag.trim()) : site);
      description =
        extractMetaTag(html, 'og:description') ||
        extractMetaTag(html, 'twitter:description') ||
        extractMetaTag(html, 'description') ||
        '';
      const rawImg =
        extractMetaTag(html, 'og:image') || extractMetaTag(html, 'twitter:image') || '';
      if (rawImg) {
        try {
          thumbnailUrl = new URL(rawImg, finalUrl).toString();
        } catch {
          thumbnailUrl = '';
        }
      }
      const rawVid =
        extractMetaTag(html, 'og:video:secure_url') || extractMetaTag(html, 'og:video') || '';
      if (rawVid && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(rawVid)) {
        try {
          videoUrl = new URL(rawVid, finalUrl).toString();
        } catch {
          videoUrl = '';
        }
      }
      siteName = extractMetaTag(html, 'og:site_name') || site;
    }
  } catch {
    // keep basic card
  }

  return {
    url: rawUrl,
    canonicalUrl: rawUrl,
    platform: videoUrl ? 'direct_video' : 'web',
    embedId: '',
    embedUrl: '',
    title,
    authorName: siteName,
    authorHandle: '',
    authorAvatar: favicon,
    textContent: description,
    thumbnailUrl,
    videoUrl,
    mediaUrls: [],
    aspectRatio: '16:9',
    durationSec: null,
    stats: {},
    resolverMode: videoUrl ? 'direct' : 'card',
    meta: { source: 'opengraph', siteName, favicon },
  };
}

export async function resolveEmbedUrl(rawInput) {
  let rawUrl = String(rawInput || '').trim();
  if (!rawUrl) throw new Error('URL is required');
  if (!/^https?:\/\//i.test(rawUrl) && /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(rawUrl)) {
    rawUrl = `https://${rawUrl}`;
  }

  let parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported');
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  // Handle t.co short links directly
  if (host === 't.co') {
    try {
      const { finalUrl } = await safeFetch(rawUrl, { timeoutMs: 7000 });
      rawUrl = finalUrl;
      parsed = new URL(finalUrl);
    } catch {
      // fall through
    }
  }

  const resolvedHost = parsed.hostname.toLowerCase().replace(/^www\./, '');

  // Direct file extensions first
  const direct = resolveDirectMedia(parsed, rawUrl);
  if (direct) return direct;

  if (
    resolvedHost === 'x.com' ||
    resolvedHost === 'twitter.com' ||
    resolvedHost === 'mobile.twitter.com' ||
    resolvedHost === 'mobile.x.com' ||
    resolvedHost === 'fxtwitter.com' ||
    resolvedHost === 'vxtwitter.com' ||
    resolvedHost === 'fixupx.com' ||
    resolvedHost === 'fixvx.com'
  ) {
    const xRes = await resolveXPost(parsed, rawUrl);
    if (xRes) return xRes;
  }

  if (resolvedHost === 'youtube.com' || resolvedHost === 'm.youtube.com' || resolvedHost === 'youtu.be') {
    const yt = await resolveYouTube(parsed, rawUrl);
    if (yt) return yt;
  }

  if (resolvedHost.endsWith('tiktok.com')) {
    const tt = await resolveTikTok(parsed, rawUrl);
    if (tt) return tt;
  }

  if (resolvedHost === 'instagram.com' || resolvedHost === 'instagr.am') {
    const ig = await resolveInstagram(parsed, rawUrl);
    if (ig) return ig;
  }

  if (resolvedHost.endsWith('reddit.com') || resolvedHost === 'redd.it' || resolvedHost === 'v.redd.it') {
    const rd = await resolveReddit(parsed, rawUrl);
    if (rd) return rd;
  }

  if (resolvedHost === 'bsky.app') {
    const bs = await resolveBluesky(parsed, rawUrl);
    if (bs) return bs;
  }

  if (resolvedHost === 'threads.net' || resolvedHost === 'threads.com') {
    const th = await resolveThreads(parsed, rawUrl);
    if (th) return th;
  }

  if (resolvedHost === 'vimeo.com' || resolvedHost === 'player.vimeo.com') {
    const vm = await resolveVimeo(parsed, rawUrl);
    if (vm) return vm;
  }

  if (resolvedHost === 'loom.com') {
    const lm = await resolveLoom(parsed, rawUrl);
    if (lm) return lm;
  }

  if (resolvedHost.endsWith('twitch.tv')) {
    const tw = resolveTwitch(parsed, rawUrl);
    if (tw) return tw;
  }

  return resolveGenericWeb(parsed, rawUrl);
}
