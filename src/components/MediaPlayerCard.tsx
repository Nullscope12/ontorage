import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  ExternalLink,
  Maximize2,
  RefreshCw,
  Star,
  Heart,
  Repeat2,
  MessageCircle,
  Eye,
  AlertCircle,
  VolumeX,
  Globe,
  ChevronLeft,
  ChevronRight,
  Clock,
  Check,
  Copy,
} from 'lucide-react';
import type { MediaItem, WorkspaceSettings } from '../types';
import {
  PLATFORM_META,
  buildIframeSrc,
  formatCompactCount,
  formatTimestamp,
} from '../lib/platforms';
import { PlatformBadge } from './Icons';
import { RichPostText } from './RichPostText';

interface MediaPlayerCardProps {
  item: MediaItem;
  settings: WorkspaceSettings;
  compact?: boolean;
  lite?: boolean;
  theatre?: boolean;
  seekRequest?: { sec: number; nonce: number } | null;
  onTimeUpdate?: (sec: number) => void;
  onOpenTheatre?: (item: MediaItem) => void;
  onRefresh?: (item: MediaItem) => Promise<void> | void;
  onToggleFavorite?: (item: MediaItem) => void;
  onModeChange?: (item: MediaItem, mode: 'direct' | 'iframe' | 'card') => void;
  extraActions?: React.ReactNode;
}

export function MediaPlayerCard({
  item,
  settings,
  compact = false,
  lite = false,
  theatre = false,
  seekRequest = null,
  onTimeUpdate,
  onOpenTheatre,
  onRefresh,
  onToggleFavorite,
  onModeChange,
  extraActions,
}: MediaPlayerCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [activated, setActivated] = useState(!lite);
  const [videoSrcIndex, setVideoSrcIndex] = useState(0);
  const [videoError, setVideoError] = useState(false);
  const [assetIdx, setAssetIdx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [iframeHeight, setIframeHeight] = useState(item.platform === 'x' ? 460 : 520);
  const [copied, setCopied] = useState(false);

  const initialMode = (): 'direct' | 'iframe' | 'card' => {
    if (item.resolverMode === 'direct' || item.resolverMode === 'iframe' || item.resolverMode === 'card') {
      if (item.platform === 'x') {
        if (!settings.xPreferDirect && item.embedUrl) return 'iframe';
        if (item.resolverMode === 'direct' && (item.videoUrl || item.textContent || item.mediaUrls.length > 0)) {
          return 'direct';
        }
        return item.embedUrl ? 'iframe' : 'card';
      }
      return item.resolverMode;
    }
    if (item.videoUrl) return 'direct';
    if (item.embedUrl) return 'iframe';
    return 'card';
  };

  const [mode, setMode] = useState<'direct' | 'iframe' | 'card'>(initialMode);

  useEffect(() => {
    setMode(initialMode());
    setVideoSrcIndex(0);
    setVideoError(false);
    setAssetIdx(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, item.videoUrl, item.resolverMode, settings.xPreferDirect]);

  useEffect(() => {
    if (!lite) setActivated(true);
  }, [lite]);

  // Listen to X/Twitter iframe resize messages
  useEffect(() => {
    if (item.platform !== 'x' || mode !== 'iframe') return;
    const handler = (e: MessageEvent) => {
      if (!e.origin.includes('twitter.com') && !e.origin.includes('x.com')) return;
      const data = e.data?.['twttr.embed'];
      if (data?.method === 'twttr.private.resize' && Array.isArray(data.params)) {
        const h = Number(data.params[0]?.height);
        if (h > 120 && h < 1400) {
          setIframeHeight(h + 12);
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [item.platform, mode]);

  // Handle seek commands from clickable timestamps (direct video, audio, YouTube & Vimeo iframes)
  useEffect(() => {
    if (!seekRequest) return;
    setActivated(true);
    if (videoRef.current) {
      videoRef.current.currentTime = seekRequest.sec;
      videoRef.current.play().catch(() => {});
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = seekRequest.sec;
      audioRef.current.play().catch(() => {});
      return;
    }
    const win = iframeRef.current?.contentWindow;
    if (win) {
      if (item.platform === 'youtube') {
        try {
          win.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [Math.floor(seekRequest.sec), true] }), '*');
          win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
        } catch {
          // fallback handled by finalIframeSrc start param
        }
      } else if (item.platform === 'vimeo') {
        try {
          win.postMessage(JSON.stringify({ method: 'setCurrentTime', value: Math.floor(seekRequest.sec) }), '*');
          win.postMessage(JSON.stringify({ method: 'play' }), '*');
        } catch {
          // ignore
        }
      }
    }
  }, [seekRequest, item.platform]);

  // Build ordered video source list (direct vs proxy fallback)
  const activeAsset = item.mediaUrls[assetIdx];
  const rawVideoUrl =
    activeAsset?.type === 'video' || activeAsset?.type === 'gif'
      ? activeAsset.url
      : item.videoUrl;
  const proxyVideoUrl =
    activeAsset?.proxyUrl ||
    item.meta?.proxyVideoUrl ||
    (rawVideoUrl && !rawVideoUrl.startsWith('/uploads/')
      ? `/api/media-proxy?url=${encodeURIComponent(rawVideoUrl)}`
      : '');

  const videoCandidates: string[] = [];
  if (rawVideoUrl) {
    if (rawVideoUrl.startsWith('/uploads/')) {
      videoCandidates.push(rawVideoUrl);
    } else if (settings.useMediaProxy && proxyVideoUrl && proxyVideoUrl !== rawVideoUrl) {
      // X/Twitter video.twimg.com rejects localhost Referer with 403; route via local proxy first
      if (item.platform === 'x' || item.platform === 'reddit') {
        videoCandidates.push(proxyVideoUrl, rawVideoUrl);
      } else {
        videoCandidates.push(rawVideoUrl, proxyVideoUrl);
      }
    } else {
      videoCandidates.push(rawVideoUrl);
    }
  }
  const currentVideoSrc = videoCandidates[videoSrcIndex] || '';

  const thumbUrl =
    activeAsset?.thumbnailUrl ||
    item.thumbnailUrl ||
    item.meta?.proxyThumbUrl ||
    '';

  const handleVideoError = () => {
    if (videoSrcIndex + 1 < videoCandidates.length) {
      setVideoSrcIndex((i) => i + 1);
    } else {
      setVideoError(true);
    }
  };

  const switchMode = (next: 'direct' | 'iframe' | 'card') => {
    setMode(next);
    setVideoError(false);
    setVideoSrcIndex(0);
    onModeChange?.(item, next);
  };

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh(item);
      setVideoError(false);
      setVideoSrcIndex(0);
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopy = () => {
    const target = item.canonicalUrl || item.url;
    navigator.clipboard?.writeText(target).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const isPortrait = item.aspectRatio === '9:16' || item.aspectRatio === '4:5';
  const iframeSrc = buildIframeSrc(
    item.platform,
    item.embedUrl,
    settings.xEmbedTheme || settings.theme
  );

  // Include enablejsapi=1 on YouTube and seek time param when jumping to a timestamp
  const finalIframeSrc = (() => {
    if (!iframeSrc) return iframeSrc;
    if (item.platform === 'youtube') {
      const sep = iframeSrc.includes('?') ? '&' : '?';
      const base = iframeSrc.includes('enablejsapi=') ? iframeSrc : `${iframeSrc}${sep}enablejsapi=1`;
      return seekRequest
        ? `${base}&start=${Math.floor(seekRequest.sec)}&autoplay=1`
        : base;
    }
    if (item.platform === 'vimeo' && seekRequest) {
      return `${iframeSrc.split('#')[0]}#t=${Math.floor(seekRequest.sec)}s`;
    }
    return iframeSrc;
  })();

  const canDirect =
    item.platform === 'x' ||
    item.platform === 'bluesky' ||
    item.platform === 'direct_video' ||
    item.platform === 'direct_audio' ||
    item.platform === 'direct_image' ||
    item.platform === 'upload' ||
    Boolean(item.videoUrl);

  const canIframe = Boolean(item.embedUrl);
  const showModeSwitcher =
    !compact && (item.platform === 'x' || item.platform === 'reddit' || item.platform === 'bluesky') && (canDirect && canIframe);

  const aspectClass =
    item.aspectRatio === '9:16'
      ? 'aspect-[9/16]'
      : item.aspectRatio === '4:5'
      ? 'aspect-[4/5]'
      : item.aspectRatio === '1:1'
      ? 'aspect-square'
      : 'aspect-video';

  const platformMeta = PLATFORM_META[item.platform] || PLATFORM_META.web;

  const renderVideoElement = (src: string, poster?: string, extraLoop?: boolean) => (
    <video
      ref={videoRef}
      key={src}
      src={src}
      poster={poster || undefined}
      controls
      playsInline
      loop={Boolean(extraLoop)}
      preload={theatre ? 'auto' : 'metadata'}
      onError={handleVideoError}
      onTimeUpdate={(e) => onTimeUpdate?.(e.currentTarget.currentTime)}
      className={`w-full h-full object-contain bg-black ${theatre ? 'max-h-[72vh]' : 'max-h-[540px]'}`}
    />
  );

  const renderLitePreview = () => (
    <button
      type="button"
      onClick={() => setActivated(true)}
      className={`relative w-full overflow-hidden group cursor-pointer bg-black/80 flex items-center justify-center ${
        compact ? 'aspect-video' : isPortrait ? 'max-h-[380px] aspect-[9/16] mx-auto' : 'aspect-video'
      }`}
    >
      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt={item.title || 'Media preview'}
          className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] group-hover:opacity-100 transition-all duration-300"
          loading="lazy"
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-end pb-3.5 px-4 text-center"
          style={{
            background: `radial-gradient(ellipse 80% 70% at 50% 40%, var(--accent-soft), transparent 70%), linear-gradient(135deg, var(--bg-elevated) 0%, var(--bg-input) 100%)`,
          }}
        >
          <span
            style={{ color: platformMeta.color }}
            className="absolute top-3 left-3 text-[10px] font-mono-ui uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/30"
          >
            {platformMeta.label}
          </span>
          <span className="text-[11.5px] text-[var(--ink-secondary)] line-clamp-1 max-w-[90%] relative z-10">
            {item.title || item.authorHandle || item.url}
          </span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none -translate-y-1">
        <span className="w-12 h-12 rounded-full bg-black/70 border border-white/25 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)] group-hover:border-transparent transition-all duration-200 shadow-lg">
          <Play className="w-5 h-5 fill-current ml-0.5" />
        </span>
      </div>
      {item.durationSec ? (
        <span className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[11px] font-mono-ui tabular-nums">
          {formatTimestamp(item.durationSec)}
        </span>
      ) : null}
    </button>
  );

  const renderBody = () => {
    // AUDIO
    if (item.platform === 'direct_audio' && item.videoUrl) {
      return (
        <div className="p-4 flex flex-col gap-2">
          <div className="text-sm font-medium text-[var(--ink)]">{item.title || 'Audio Clip'}</div>
          <audio
            ref={audioRef}
            src={item.videoUrl}
            controls
            onTimeUpdate={(e) => onTimeUpdate?.(e.currentTarget.currentTime)}
            className="w-full"
          />
        </div>
      );
    }

    // IMAGE
    if (item.platform === 'direct_image') {
      const imgUrl = item.thumbnailUrl || item.mediaUrls[0]?.url || item.url;
      return (
        <div className="bg-black/30 flex items-center justify-center">
          <img
            src={imgUrl}
            alt={item.title}
            className={`max-w-full object-contain ${theatre ? 'max-h-[72vh]' : 'max-h-[520px]'}`}
          />
        </div>
      );
    }

    // WEB BOOKMARK CARD
    if (item.platform === 'web' || (mode === 'card' && item.platform !== 'x' && item.platform !== 'bluesky')) {
      return (
        <a
          href={item.canonicalUrl || item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-stretch justify-between gap-4 p-4 hover:bg-[var(--bg-hover)] transition-colors no-underline"
        >
          <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
            <div>
              <div className="text-[14px] font-semibold text-[var(--ink)] line-clamp-2">
                {item.title || item.url}
              </div>
              {item.textContent ? (
                <p className="text-[12.5px] text-[var(--ink-secondary)] line-clamp-2 mt-1 m-0">
                  {item.textContent}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-2 text-[11.5px] text-[var(--ink-muted)] mt-1">
              {item.meta?.favicon ? (
                <img src={item.meta.favicon} alt="" className="w-3.5 h-3.5 rounded-sm" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span className="truncate">{item.meta?.siteName || item.authorName || item.url}</span>
            </div>
          </div>
          {item.thumbnailUrl ? (
            <img
              src={item.thumbnailUrl}
              alt=""
              className="w-32 h-24 rounded-md object-cover shrink-0 border border-[var(--border-subtle)] hidden sm:block"
              loading="lazy"
            />
          ) : null}
        </a>
      );
    }

    // SOCIAL POST CARD (X.com / Bluesky direct native view!)
    if ((item.platform === 'x' || item.platform === 'bluesky') && mode === 'direct') {
      const hasAssets = item.mediaUrls.length > 0;
      const showVideo = Boolean(currentVideoSrc) && !videoError && (!activeAsset || activeAsset.type !== 'image');
      const showPhoto = activeAsset?.type === 'image';

      return (
        <div className="flex flex-col">
          {/* Author + Tweet Body */}
          <div className="px-4 pt-3.5 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {item.authorAvatar ? (
                  <img
                    src={item.authorAvatar}
                    alt={item.authorName}
                    className="w-9 h-9 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-xs font-semibold text-[var(--ink-secondary)] shrink-0">
                    {(item.authorName || item.authorHandle || 'X').replace('@', '').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[var(--ink)] truncate">
                    {item.authorHandle ? (
                      <a
                        href={
                          item.platform === 'bluesky'
                            ? `https://bsky.app/profile/${encodeURIComponent(item.authorHandle.replace(/^@/, ''))}`
                            : `https://x.com/${encodeURIComponent(item.authorHandle.replace(/^@/, ''))}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-inherit no-underline hover:underline"
                      >
                        {item.authorName || item.authorHandle}
                      </a>
                    ) : (
                      item.authorName || 'Social Post'
                    )}
                  </div>
                  {item.authorHandle ? (
                    <a
                      href={
                        item.platform === 'bluesky'
                          ? `https://bsky.app/profile/${encodeURIComponent(item.authorHandle.replace(/^@/, ''))}`
                          : `https://x.com/${encodeURIComponent(item.authorHandle.replace(/^@/, ''))}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="block text-[12px] text-[var(--ink-muted)] hover:text-[var(--accent)] truncate no-underline"
                    >
                      {item.authorHandle}
                    </a>
                  ) : null}
                </div>
              </div>
              {item.stats?.publishedAt ? (
                <span className="text-[11px] text-[var(--ink-muted)] whitespace-nowrap shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(item.stats.publishedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              ) : null}
            </div>

            {item.textContent ? (
              <p
                className={`mt-2.5 mb-0 text-[var(--ink)] whitespace-pre-wrap leading-relaxed ${
                  compact ? 'text-[12.5px] line-clamp-3' : 'text-[14px]'
                }`}
              >
                <RichPostText
                  text={item.textContent}
                  platform={item.platform}
                  onTimestampClick={(sec) => {
                    setActivated(true);
                    if (videoRef.current) {
                      videoRef.current.currentTime = sec;
                      videoRef.current.play().catch(() => {});
                    } else if (audioRef.current) {
                      audioRef.current.currentTime = sec;
                      audioRef.current.play().catch(() => {});
                    } else if (iframeRef.current?.contentWindow && item.platform === 'youtube') {
                      iframeRef.current.contentWindow.postMessage(
                        JSON.stringify({ event: 'command', func: 'seekTo', args: [sec, true] }),
                        '*'
                      );
                    }
                  }}
                />
              </p>
            ) : null}
          </div>

          {/* Native Video or Photo */}
          {showVideo ? (
            <div className="relative bg-black">
              {!activated ? (
                renderLitePreview()
              ) : (
                <div className={`w-full flex items-center justify-center bg-black ${isPortrait && !theatre ? 'max-h-[480px]' : ''}`}>
                  {renderVideoElement(
                    currentVideoSrc,
                    thumbUrl,
                    Boolean(item.meta?.isGif || activeAsset?.type === 'gif')
                  )}
                </div>
              )}
              {hasAssets && item.mediaUrls.length > 1 ? (
                <CarouselNav
                  index={assetIdx}
                  total={item.mediaUrls.length}
                  onPrev={() => {
                    setAssetIdx((i) => Math.max(0, i - 1));
                    setVideoSrcIndex(0);
                    setVideoError(false);
                  }}
                  onNext={() => {
                    setAssetIdx((i) => Math.min(item.mediaUrls.length - 1, i + 1));
                    setVideoSrcIndex(0);
                    setVideoError(false);
                  }}
                />
              ) : null}
            </div>
          ) : showPhoto && activeAsset?.url ? (
            <div className="relative bg-black/40 flex items-center justify-center">
              <img
                src={activeAsset.url}
                alt={item.title}
                className={`max-w-full object-contain ${compact ? 'max-h-[240px]' : theatre ? 'max-h-[62vh]' : 'max-h-[480px]'}`}
                loading="lazy"
              />
              {item.mediaUrls.length > 1 ? (
                <CarouselNav
                  index={assetIdx}
                  total={item.mediaUrls.length}
                  onPrev={() => setAssetIdx((i) => Math.max(0, i - 1))}
                  onNext={() => setAssetIdx((i) => Math.min(item.mediaUrls.length - 1, i + 1))}
                />
              ) : null}
            </div>
          ) : videoError && item.embedUrl ? (
            <div className="px-4 py-3 bg-[var(--bg-elevated)] border-y border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[12px] text-[var(--ink-secondary)]">
                <AlertCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>Direct video stream blocked by host. Switch to official embed?</span>
              </div>
              <button
                type="button"
                onClick={() => switchMode('iframe')}
                className="px-2.5 py-1 rounded-md text-[11.5px] font-medium btn-primary cursor-pointer shrink-0"
              >
                Use {item.platform === 'x' ? 'X' : 'Official'} Embed
              </button>
            </div>
          ) : null}

          {/* Quoted Post (div wrapper so inner URLs/mentions stay independently clickable) */}
          {item.meta?.quotedPost && !compact ? (
            <div className="mx-4 mt-3 p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] transition-colors">
              <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-[var(--ink)]">
                <a
                  href={item.meta.quotedPost.url || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-inherit no-underline hover:underline truncate"
                >
                  {item.meta.quotedPost.authorName}{' '}
                  <span className="text-[var(--ink-muted)] font-normal">
                    {item.meta.quotedPost.authorHandle}
                  </span>
                </a>
                {item.meta.quotedPost.url ? (
                  <a
                    href={item.meta.quotedPost.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-[var(--ink-muted)] hover:text-[var(--accent)] shrink-0"
                    title="Open quoted post"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : null}
              </div>
              <p className="text-[12.5px] text-[var(--ink-secondary)] mt-1 mb-0 whitespace-pre-wrap">
                <RichPostText text={item.meta.quotedPost.text} platform={item.platform} />
              </p>
            </div>
          ) : null}

          {/* Engagement stats */}
          {(item.stats?.likes || item.stats?.retweets || item.stats?.replies || item.stats?.views) ? (
            <div className="px-4 py-2.5 flex items-center gap-4 text-[11.5px] text-[var(--ink-muted)] tabular-nums border-t border-[var(--border-subtle)] mt-3">
              {item.stats.replies != null ? (
                <span className="inline-flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {formatCompactCount(item.stats.replies)}
                </span>
              ) : null}
              {item.stats.retweets != null ? (
                <span className="inline-flex items-center gap-1">
                  <Repeat2 className="w-3.5 h-3.5" />
                  {formatCompactCount(item.stats.retweets)}
                </span>
              ) : null}
              {item.stats.likes != null ? (
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" />
                  {formatCompactCount(item.stats.likes)}
                </span>
              ) : null}
              {item.stats.views != null ? (
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {formatCompactCount(item.stats.views)}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      );
    }

    // DIRECT MP4 / UPLOAD / REDDIT DIRECT VIDEO
    if (mode === 'direct' && currentVideoSrc) {
      if (videoError) {
        return (
          <div className="p-6 flex flex-col items-center justify-center gap-2 text-center bg-[var(--bg-input)]">
            <AlertCircle className="w-6 h-6 text-[var(--accent)]" />
            <p className="text-sm text-[var(--ink-secondary)] m-0">
              Video stream failed to load directly.
            </p>
            <div className="flex items-center gap-2 mt-1">
              {item.embedUrl ? (
                <button
                  type="button"
                  onClick={() => switchMode('iframe')}
                  className="px-3 py-1.5 rounded-md text-xs btn-primary cursor-pointer"
                >
                  Try Official Embed
                </button>
              ) : null}
              <a
                href={item.canonicalUrl || item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-md text-xs border border-[var(--border-strong)] text-[var(--ink)] no-underline hover:bg-[var(--bg-hover)]"
              >
                Open Source
              </a>
            </div>
          </div>
        );
      }

      if (!activated) return renderLitePreview();

      return (
        <div className="relative bg-black">
          {item.platform === 'reddit' && item.meta?.hasSeparateAudio ? (
            <div className="px-3 py-1.5 bg-amber-500/15 text-amber-300 text-[11.5px] flex items-center gap-1.5 border-b border-amber-500/25">
              <VolumeX className="w-3.5 h-3.5" />
              <span>Reddit direct stream is video-only — switch to Embed for audio.</span>
            </div>
          ) : null}
          <div className={`w-full flex items-center justify-center ${aspectClass} max-h-[540px]`}>
            {renderVideoElement(currentVideoSrc, thumbUrl)}
          </div>
        </div>
      );
    }

    // IFRAME EMBEDS (YouTube, Official X, TikTok, Instagram, Reddit, Bluesky, Threads, Vimeo, Loom, Twitch)
    if (mode === 'iframe' && finalIframeSrc) {
      if (!activated) return renderLitePreview();

      if (item.platform === 'x') {
        return (
          <div className="w-full bg-[var(--bg-canvas)] flex justify-center overflow-hidden p-2">
            <iframe
              src={finalIframeSrc}
              title={item.title || 'X post'}
              style={{ height: `${iframeHeight}px`, maxWidth: '550px', width: '100%' }}
              className="border-0 rounded-lg bg-transparent"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        );
      }

      if (item.platform === 'tiktok') {
        return (
          <div className="w-full bg-black/40 flex justify-center py-2">
            <iframe
              src={finalIframeSrc}
              title={item.title || 'TikTok video'}
              style={{ width: '340px', maxWidth: '100%', height: theatre ? '640px' : '580px' }}
              className="border-0 rounded-lg bg-black"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        );
      }

      if (item.platform === 'instagram' || item.platform === 'threads') {
        return (
          <div className="w-full bg-[var(--bg-canvas)] flex justify-center py-2">
            <iframe
              src={finalIframeSrc}
              title={item.title || `${item.platform} post`}
              style={{ width: '440px', maxWidth: '100%', height: '560px' }}
              className="border-0 rounded-lg bg-white"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        );
      }

      if (item.platform === 'reddit' || item.platform === 'bluesky') {
        return (
          <div className="w-full bg-[var(--bg-canvas)] flex justify-center p-2">
            <iframe
              src={finalIframeSrc}
              title={item.title || `${item.platform} post`}
              style={{ width: '100%', maxWidth: '640px', height: item.platform === 'reddit' ? '500px' : '460px' }}
              className="border-0 rounded-lg bg-transparent"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        );
      }

      // YouTube, Vimeo, Loom, Twitch
      return (
        <div
          className={`w-full bg-black ${
            isPortrait ? 'max-w-[360px] mx-auto aspect-[9/16]' : 'aspect-video'
          }`}
        >
          <iframe
            ref={iframeRef}
            src={finalIframeSrc}
            title={item.title || 'Embedded video'}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      );
    }

    // Fallback card
    return (
      <div className="p-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm font-medium text-[var(--ink)] truncate">{item.title || item.url}</div>
          <div className="text-xs text-[var(--ink-muted)] truncate mt-0.5">{item.url}</div>
        </div>
        <a
          href={item.canonicalUrl || item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-md text-xs btn-primary no-underline shrink-0"
        >
          Open Link
        </a>
      </div>
    );
  };

  return (
    <div
      className={`rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)] ${
        theatre ? 'border-[var(--border-strong)]' : ''
      }`}
    >
      {/* Slim Header Bar */}
      <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center gap-2 min-w-0">
          <PlatformBadge platform={item.platform} />
          {!compact && item.platform !== 'x' && item.platform !== 'bluesky' && item.title ? (
            <span className="text-[12px] text-[var(--ink-secondary)] truncate">{item.title}</span>
          ) : null}
          {!compact && item.authorName && item.platform === 'youtube' ? (
            <span className="text-[11px] text-[var(--ink-muted)] truncate hidden sm:inline">
              · {item.authorName}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {showModeSwitcher ? (
            <div className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] p-0.5 mr-1">
              <button
                type="button"
                onClick={() => switchMode('direct')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                  mode === 'direct'
                    ? 'bg-[var(--bg-elevated)] text-[var(--ink)] shadow-sm border border-[var(--border-subtle)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent'
                }`}
                title="Play natively inside Ontorage"
              >
                Direct
              </button>
              <button
                type="button"
                onClick={() => switchMode('iframe')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                  mode === 'iframe'
                    ? 'bg-[var(--bg-elevated)] text-[var(--ink)] shadow-sm border border-[var(--border-subtle)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent'
                }`}
                title="Official platform embed"
              >
                Embed
              </button>
            </div>
          ) : null}

          {onToggleFavorite ? (
            <button
              type="button"
              onClick={() => onToggleFavorite(item)}
              className="p-1.5 rounded-md btn-ghost cursor-pointer"
              title={item.isFavorite ? 'Remove favorite' : 'Favorite'}
            >
              <Star
                className={`w-3.5 h-3.5 ${item.isFavorite ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
              />
            </button>
          ) : null}

          {onRefresh && !item.isLocalUpload ? (
            <button
              type="button"
              onClick={handleRefresh}
              className="p-1.5 rounded-md btn-ghost cursor-pointer"
              title="Re-fetch fresh video stream & metadata"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          ) : null}

          {!compact ? (
            <button
              type="button"
              onClick={handleCopy}
              className="p-1.5 rounded-md btn-ghost cursor-pointer"
              title="Copy link"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          ) : null}

          {onOpenTheatre && !theatre ? (
            <button
              type="button"
              onClick={() => onOpenTheatre(item)}
              className="p-1.5 rounded-md btn-ghost cursor-pointer"
              title="Open Theatre & Timestamp Notes"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          ) : null}

          {!item.isLocalUpload ? (
            <a
              href={item.canonicalUrl || item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-md btn-ghost inline-flex items-center"
              title="Open original post"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : null}

          {extraActions}
        </div>
      </div>

      {/* Main Playable Body */}
      {renderBody()}
    </div>
  );
}

function CarouselNav({
  index,
  total,
  onPrev,
  onNext,
}: {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <>
      {index > 0 ? (
        <button
          type="button"
          onClick={onPrev}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/85 cursor-pointer border border-white/15"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      ) : null}
      {index < total - 1 ? (
        <button
          type="button"
          onClick={onNext}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/85 cursor-pointer border border-white/15"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      ) : null}
      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[11px] font-mono-ui">
        {index + 1}/{total}
      </span>
    </>
  );
}
