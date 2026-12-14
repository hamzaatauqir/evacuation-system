/**
 * Admin-managed homepage advertisement (popup + banner) for the public site.
 *
 * Fetches the active advertisement from the backend's public, read-only API
 * and renders it. The Flask homepage gets the same payload embedded server-side
 * and rendered by static/js/site-ads.js; this is the React equivalent for
 * cwakuwait.com, which is a separate origin from the backend.
 *
 * Safety model, carried over from site-ads.js: administrator-entered content is
 * rendered exclusively as React text nodes — never dangerouslySetInnerHTML — so
 * it can never be interpreted as HTML. Click-through URLs are re-validated
 * client-side (defence in depth; the server already rejects unsafe schemes).
 * Any failure is swallowed: the homepage must keep working without the ad.
 */
import { type CSSProperties, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  type AdBanner,
  type AdPayload,
  type AdPopup,
  type PublicAdsResponse,
  AD_FETCH_TIMEOUT_MS,
  PUBLIC_ADS_ENDPOINT,
  bannerDismissalKey,
  ctaAttributes,
  popupDismissalKey,
  shouldCollapseDetails,
  shouldShowPopup,
  telHref,
} from "../lib/homepageAds";
import { buildApiUrl } from "../lib/api";

// ── Storage wrappers (private modes throw on access) ───────────────

function storageGet(store: Storage | undefined, key: string) {
  try {
    return store?.getItem(key) ?? null;
  } catch (_err) {
    return null;
  }
}

function storageSet(store: Storage | undefined, key: string, value: string) {
  try {
    store?.setItem(key, value);
  } catch (_err) {
    /* best-effort */
  }
}

function currentHost() {
  return (typeof window !== "undefined" && window.location?.host) || "";
}

// ── Shared pieces ──────────────────────────────────────────────────

interface AdMediaProps {
  image: string;
  mobileImage: string;
  alt: string;
  eager?: boolean;
  className?: string;
}

/** Poster image. Never cropped: natural aspect ratio, no height cap. */
function AdMedia({ image, mobileImage, alt, eager, className }: AdMediaProps) {
  const [broken, setBroken] = useState(false);
  if (!image || broken) return null;
  const img = (
    <img
      src={image}
      alt={alt || ""}
      loading={eager ? "eager" : "lazy"}
      onError={() => setBroken(true)}
    />
  );
  return (
    <div className={className ? `cwa-ad-media ${className}` : "cwa-ad-media"}>
      {mobileImage ? (
        <picture>
          <source media="(max-width: 640px)" srcSet={mobileImage} />
          {img}
        </picture>
      ) : (
        img
      )}
    </div>
  );
}

function prefersReducedMotion() {
  try {
    return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  } catch (_err) {
    return false;
  }
}

// Clicks that must not switch the sound on: anything inside the video player
// (its own controls and the picture handle sound themselves) and anything that
// closes the advertisement — the close buttons, and the dimmed backdrop itself
// (not the dialog inside it).
const NO_UNMUTE_TARGETS = ".cwa-ad-player, .cwa-ad-close, .cwa-ad-banner-close";

function clickClosesOrControls(target: Element | null) {
  if (!target) return false;
  if (target.classList?.contains("cwa-ad-overlay")) return true;
  return Boolean(target.closest?.(NO_UNMUTE_TARGETS));
}

/** Width ÷ height assumed until the video's own size is known (portrait phone video). */
const DEFAULT_ASPECT = 9 / 16;

/** Wider than this is laid out as a landscape video (stacked above the text). */
function orientationOf(aspect: number) {
  return aspect >= 1.15 ? "landscape" : "portrait";
}

function aspectStyle(aspect: number): CSSProperties {
  return { ["--ar" as string]: aspect.toFixed(4) } as CSSProperties;
}

function formatTime(seconds: number) {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/** CSS url() for an admin-supplied media path; quotes/backslashes/newlines are escaped. */
function cssUrl(url: string) {
  return `url("${url.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
}

const ICON_PATHS = {
  play: "M8 5.14v13.72a1 1 0 0 0 1.52.85l10.8-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z",
  pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
  sound:
    "M4 9v6h4l5 4V5L8 9H4zm12.5 3A4.5 4.5 0 0 0 14 7.97v8.06A4.5 4.5 0 0 0 16.5 12zM14 3.23v2.06a7 7 0 0 1 0 13.42v2.06a9 9 0 0 0 0-17.54z",
  muted:
    "M4 9v6h4l5 4V5L8 9H4zm12.59 3L14 9.41 15.41 8 18 10.59 20.59 8 22 9.41 19.41 12 22 14.59 20.59 16 18 13.41 15.41 16 14 14.59z",
  expand: "M4 9V4h5v2H6v3H4zm10-5h6v5h-2V6h-4V4zM4 15h2v3h3v2H4v-5zm14 3v-3h2v5h-5v-2h3z",
} as const;

function PlayerIcon({ name }: { name: keyof typeof ICON_PATHS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/**
 * Start a video with sound when the browser allows it, otherwise muted.
 *
 * Browsers refuse unmuted playback until the visitor has interacted with the
 * page (NotAllowedError); then it starts muted and onMutedFallback() arms the
 * switch-sound-on-first-click behaviour. If even muted playback is refused
 * (e.g. data saver), onRefused() lets the player show its play button. Any
 * other rejection (e.g. the element was removed) is ignored.
 */
function startWithSound(
  video: HTMLVideoElement,
  onMutedFallback: () => void,
  onRefused: () => void
) {
  video.muted = false;
  const attempt = video.play();
  if (!attempt) return;
  attempt.catch((err: unknown) => {
    if ((err as { name?: string })?.name !== "NotAllowedError") return;
    // Set the property, not just the attribute: iOS checks it before play().
    video.muted = true;
    onMutedFallback();
    video.play()?.catch(onRefused);
  });
}

type PlayerState = "loading" | "playing" | "paused" | "ended";

interface AdVideoProps {
  src: string;
  poster: string;
  label: string;
  onFail: () => void;
  /** Hold autoplay (and pause) while true — e.g. the banner while the popup is open. */
  hold?: boolean;
  /** Only start once at least half the video is on screen (inline placements). */
  startWhenVisible?: boolean;
  className?: string;
  /** Reports the video's width ÷ height once known, so the layout can fit it. */
  onAspect?: (aspect: number) => void;
}

/**
 * Advertisement video player (popup or banner), with its own controls.
 *
 * Starts on its own, with sound when the browser allows it. Browsers block
 * sound until the visitor has clicked or tapped the page, so it may start
 * muted: the sound then switches on at the visitor's first click anywhere
 * outside the player and the close buttons, or when they tap the picture or
 * the "Tap for sound" button. The placement's image is the cover picture
 * (and a soft blurred backdrop); if the video cannot play, onFail swaps the
 * image back in.
 *
 * The banner passes `hold` while the popup is open and `startWhenVisible`, so
 * two videos never play at once and an off-screen banner never downloads.
 */
function AdVideo({
  src,
  poster,
  label,
  onFail,
  hold = false,
  startWhenVisible = false,
  className,
  onAspect,
}: AdVideoProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const startedRef = useRef(false);
  const idleTimer = useRef<number | undefined>(undefined);
  const pointerType = useRef("mouse");
  const autoplay = useMemo(() => !prefersReducedMotion(), []);
  const [muted, setMuted] = useState(true);
  const [visible, setVisible] = useState(!startWhenVisible);
  const [awaitingGesture, setAwaitingGesture] = useState(false);
  const [state, setState] = useState<PlayerState>(() =>
    autoplay && !startWhenVisible ? "loading" : "paused"
  );
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    startedRef.current = false;
    setAwaitingGesture(false);
  }, [src]);

  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  // Controls fade away while the video plays untouched, and come back on
  // pointer movement, focus or pause.
  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), 2600);
  }, []);

  // Muted fallback: switch the sound on at the visitor's first click/tap.
  // One-shot, so a visitor who later mutes it is never overridden.
  useEffect(() => {
    if (!awaitingGesture) return;
    function onClick(event: MouseEvent) {
      if (clickClosesOrControls(event.target as Element | null)) return;
      document.removeEventListener("click", onClick, true);
      setAwaitingGesture(false);
      const video = videoRef.current;
      if (!video || !video.isConnected || !video.muted) return;
      video.muted = false;
      if (video.paused && startedRef.current) {
        video.play()?.catch(() => {
          /* the visitor can still use the play button */
        });
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [awaitingGesture]);

  useEffect(() => {
    if (!startWhenVisible) return;
    const target = wrapRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [startWhenVisible, src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (hold) {
      if (!video.paused) video.pause();
      return;
    }
    if (!autoplay || !visible || startedRef.current) return;
    startedRef.current = true;
    startWithSound(
      video,
      () => setAwaitingGesture(true),
      () => setState("paused")
    );
  }, [hold, visible, autoplay, src]);

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    startedRef.current = true;
    video.play()?.catch(() => setState("paused"));
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) play();
    else video.pause();
    wake();
  };

  const soundOn = () => {
    const video = videoRef.current;
    if (!video) return;
    setAwaitingGesture(false);
    video.muted = false;
    if (video.paused) play();
    wake();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted) soundOn();
    else video.muted = true;
    wake();
  };

  // Tapping the picture: sound on if it is still waiting for a gesture; on a
  // touch screen with the controls hidden, just bring the controls back;
  // otherwise play/pause.
  const onPictureClick = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted && awaitingGesture) {
      soundOn();
      return;
    }
    if (pointerType.current === "touch" && idle && !video.paused) {
      wake();
      return;
    }
    togglePlay();
  };

  const toggleFullscreen = () => {
    const wrap = wrapRef.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => void;
    };
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.()?.catch(() => {});
      } else if (doc.webkitFullscreenElement) {
        doc.webkitExitFullscreen?.();
      } else if (wrap?.requestFullscreen) {
        wrap.requestFullscreen().catch(() => {});
      } else if (wrap?.webkitRequestFullscreen) {
        wrap.webkitRequestFullscreen();
      } else {
        // iPhone: only the video element itself can go full screen.
        video?.webkitEnterFullscreen?.();
      }
    } catch (_err) {
      /* full screen is optional */
    }
  };

  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  const showBigPlay = state === "paused" || state === "ended";
  const classes = ["cwa-ad-media", "cwa-ad-video", "cwa-ad-player", className].filter(Boolean).join(" ");

  return (
    <div
      ref={wrapRef}
      className={classes}
      data-state={state}
      data-muted={muted ? "true" : "false"}
      data-idle={idle && state === "playing" ? "true" : "false"}
      data-waiting={waiting && state !== "paused" ? "true" : "false"}
      onPointerDown={(event) => {
        pointerType.current = event.pointerType || "mouse";
      }}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") wake();
      }}
      onMouseLeave={() => {
        if (state === "playing") setIdle(true);
      }}
    >
      <div className="cwa-ad-player-bg" aria-hidden="true" />
      {poster ? (
        <div className="cwa-ad-player-poster" aria-hidden="true" style={{ backgroundImage: cssUrl(poster) }} />
      ) : null}
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        aria-label={label}
        muted
        playsInline
        preload={autoplay && !startWhenVisible ? "auto" : "metadata"}
        onClick={onPictureClick}
        onError={onFail}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          setDuration(Number.isFinite(video.duration) ? video.duration : 0);
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            onAspect?.(video.videoWidth / video.videoHeight);
          }
        }}
        onDurationChange={(event) => {
          const value = event.currentTarget.duration;
          setDuration(Number.isFinite(value) ? value : 0);
        }}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onPlay={() => {
          setState("playing");
          wake();
        }}
        onPlaying={() => {
          setWaiting(false);
          setState("playing");
        }}
        onPause={(event) => setState(event.currentTarget.ended ? "ended" : "paused")}
        onEnded={() => setState("ended")}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
      />
      <span className="cwa-ad-spinner" aria-hidden="true" />
      {showBigPlay ? (
        <button type="button" className="cwa-ad-bigplay" aria-label="Play video" onClick={play}>
          <PlayerIcon name="play" />
        </button>
      ) : null}
      {muted ? (
        <button type="button" className="cwa-ad-unmute" onClick={soundOn}>
          <PlayerIcon name="muted" />
          <span>Tap for sound</span>
        </button>
      ) : null}
      <div className="cwa-ad-controls">
        <button
          type="button"
          className="cwa-ad-ctl"
          aria-label={state === "playing" ? "Pause video" : "Play video"}
          onClick={togglePlay}
        >
          <PlayerIcon name={state === "playing" ? "pause" : "play"} />
        </button>
        <span className="cwa-ad-time" aria-hidden="true">
          {formatTime(time)}
        </span>
        <input
          type="range"
          className="cwa-ad-seek"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(time, duration || 0)}
          disabled={!duration}
          aria-label="Video position"
          aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
          style={{ ["--p" as string]: `${progress.toFixed(2)}%` } as CSSProperties}
          onChange={(event) => {
            const video = videoRef.current;
            const next = Number(event.currentTarget.value);
            if (video && Number.isFinite(next)) {
              video.currentTime = next;
              setTime(next);
            }
            wake();
          }}
        />
        <span className="cwa-ad-time" aria-hidden="true">
          {formatTime(duration)}
        </span>
        <button
          type="button"
          className="cwa-ad-ctl"
          aria-label={muted ? "Turn sound on" : "Mute"}
          onClick={toggleMute}
        >
          <PlayerIcon name={muted ? "muted" : "sound"} />
        </button>
        <button type="button" className="cwa-ad-ctl" aria-label="Full screen" onClick={toggleFullscreen}>
          <PlayerIcon name="expand" />
        </button>
      </div>
    </div>
  );
}

interface AdLinkProps {
  label: string;
  url: string;
  newTab?: boolean;
  className?: string;
}

/** Link with a validated href; renders nothing when the URL is unsafe. */
function AdLink({ label, url, newTab, className }: AdLinkProps) {
  const attrs = useMemo(() => ctaAttributes(url, newTab, currentHost()), [url, newTab]);
  if (!attrs) return null;
  return (
    <a
      className={className}
      href={attrs.href}
      target={attrs.target || undefined}
      rel={attrs.rel || undefined}
    >
      {label}
      {attrs.external ? (
        <>
          <span className="cwa-ad-external" aria-hidden="true">
            {" ↗"}
          </span>
          <span className="cwa-sr-only"> (external website)</span>
        </>
      ) : null}
    </a>
  );
}

function UrduBlock({ heading, description }: { heading: string; description: string }) {
  if (!heading && !description) return null;
  return (
    <div className="cwa-ad-urdu" dir="rtl" lang="ur">
      {heading ? <strong>{heading}</strong> : null}
      {description ? <p>{description}</p> : null}
    </div>
  );
}

// ── Popup ──────────────────────────────────────────────────────────

const FOCUSABLE =
  'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function AdPopupDialog({ popup, onClose }: { popup: AdPopup; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const headingId = useId();
  const descId = useId();
  const detailsId = useId();

  const [videoFailed, setVideoFailed] = useState(false);
  const [aspect, setAspect] = useState(DEFAULT_ASPECT);
  const showVideo = Boolean(popup.video) && !videoFailed;
  // The video layout keeps the text in its own scrolling panel beside (or
  // below) the video with the button pinned at the bottom, so there is no
  // need to collapse a long description there.
  const collapsible = !showVideo && shouldCollapseDetails(popup);
  const [expanded, setExpanded] = useState(false);
  const showDetails = !collapsible || expanded;

  // Focus trap + Escape. Capture phase so the dialog wins over page handlers.
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    function onKeydown(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const items = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeydown, true);
    return () => {
      document.removeEventListener("keydown", onKeydown, true);
      try {
        previousFocus?.focus?.();
      } catch (_err) {
        /* the trigger may have unmounted */
      }
    };
  }, [onClose]);

  // Lock background scroll. Compensating padding for the removed scrollbar
  // keeps the page from shifting sideways as the dialog opens.
  useEffect(() => {
    const { body, documentElement } = document;
    const previousOverflow = body.style.overflow;
    const previousPadding = body.style.paddingRight;
    const scrollbar = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPadding;
    };
  }, []);

  const tel = telHref(popup.contact);
  const hasContactRow = Boolean(popup.contact || popup.website);

  const content = (
    <>
      <span className="cwa-ad-badge">{popup.disclosure || "Announcement"}</span>
      {popup.heading ? (
        <h2 className="cwa-ad-heading" id={headingId}>
          {popup.heading}
        </h2>
      ) : null}

      {collapsible ? (
        <button
          type="button"
          className="cwa-ad-disclosure"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show less" : "Show full details"}
        </button>
      ) : null}

      {/* Collapsed only — never dropped. */}
      {showDetails ? (
        <div className="cwa-ad-details" id={detailsId}>
          {popup.description ? (
            <p className="cwa-ad-desc" id={descId}>
              {popup.description}
            </p>
          ) : null}
          <UrduBlock heading={popup.headingUr} description={popup.descriptionUr} />
        </div>
      ) : null}
    </>
  );

  const cta = popup.ctaLabel ? (
    <div className="cwa-ad-actions">
      <AdLink
        label={popup.ctaLabel}
        url={popup.ctaUrl}
        newTab={popup.ctaNewTab}
        className="cwa-ad-btn cwa-ad-cta"
      />
    </div>
  ) : null;

  const contactRow = hasContactRow ? (
    <div className="cwa-ad-contact-row">
      {popup.contact ? (
        tel ? (
          <a className="cwa-ad-contact" href={tel}>
            {popup.contact}
          </a>
        ) : (
          <span className="cwa-ad-contact">{popup.contact}</span>
        )
      ) : null}
      {popup.website ? (
        <AdLink label={popup.website} url={popup.website} newTab className="cwa-ad-website" />
      ) : null}
    </div>
  ) : null;

  return (
    <div
      className="cwa-ad-overlay"
      onMouseDown={(event) => {
        // Backdrop click closes; never the only way out.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={showVideo ? "cwa-ad-dialog cwa-ad-dialog--video" : "cwa-ad-dialog"}
        data-orient={showVideo ? orientationOf(aspect) : undefined}
        style={showVideo ? aspectStyle(aspect) : undefined}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={popup.heading ? headingId : undefined}
        aria-label={popup.heading ? undefined : popup.disclosure || "Announcement"}
        aria-describedby={popup.description && showDetails ? descId : undefined}
      >
        <button
          type="button"
          className="cwa-ad-close"
          aria-label="Close advertisement"
          onClick={onClose}
          ref={closeRef}
        >
          ✕
        </button>

        {showVideo ? (
          <>
            <AdVideo
              src={popup.video || ""}
              poster={popup.image}
              label={popup.heading || popup.alt || popup.disclosure || "Announcement video"}
              onFail={() => setVideoFailed(true)}
              onAspect={setAspect}
            />
            <div className="cwa-ad-panel">
              {/* Only the text scrolls; the button stays pinned below it. */}
              <div className="cwa-ad-scroll cwa-ad-panel-scroll">
                <div className="cwa-ad-body">{content}</div>
              </div>
              {cta || contactRow ? (
                <div className="cwa-ad-panel-foot">
                  {cta}
                  {contactRow}
                </div>
              ) : null}
            </div>
          </>
        ) : (
          /* Only this region scrolls, so the close button stays reachable. */
          <div className="cwa-ad-scroll">
            <AdMedia image={popup.image} mobileImage={popup.mobileImage} alt={popup.alt} eager />
            <div className="cwa-ad-body">
              {content}
              {cta}
              {contactRow}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Banner ─────────────────────────────────────────────────────────

function AdBannerCard({
  banner,
  onDismiss,
  holdVideo,
}: {
  banner: AdBanner;
  onDismiss: () => void;
  holdVideo: boolean;
}) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [aspect, setAspect] = useState(DEFAULT_ASPECT);
  const showVideo = Boolean(banner.video) && !videoFailed;
  return (
    <article
      className={showVideo ? "cwa-ad-banner cwa-ad-banner--video" : "cwa-ad-banner"}
      data-orient={showVideo ? orientationOf(aspect) : undefined}
      style={showVideo ? aspectStyle(aspect) : undefined}
      aria-label={`${banner.disclosure || "Announcement"}: ${banner.heading || ""}`}
    >
      <div className="cwa-ad-banner-copy">
        <span className="cwa-ad-badge">{banner.disclosure || "Announcement"}</span>
        {banner.heading ? <h2 className="cwa-ad-banner-heading">{banner.heading}</h2> : null}
        {banner.description ? <p className="cwa-ad-banner-desc">{banner.description}</p> : null}
        <UrduBlock heading={banner.headingUr} description={banner.descriptionUr} />
        {banner.buttonLabel ? (
          <div className="cwa-ad-actions">
            <AdLink
              label={banner.buttonLabel}
              url={banner.buttonUrl}
              newTab
              className="cwa-ad-btn"
            />
          </div>
        ) : null}
      </div>
      {showVideo ? (
        <AdVideo
          src={banner.video || ""}
          poster={banner.image}
          label={banner.heading || banner.alt || banner.disclosure || "Announcement video"}
          onFail={() => setVideoFailed(true)}
          hold={holdVideo}
          startWhenVisible
          className="cwa-ad-banner-media"
          onAspect={setAspect}
        />
      ) : (
        <AdMedia
          image={banner.image}
          mobileImage={banner.mobileImage}
          alt={banner.alt}
          className="cwa-ad-banner-media"
        />
      )}
      {banner.dismissible ? (
        <button
          type="button"
          className="cwa-ad-banner-close"
          aria-label={`Dismiss this ${(banner.disclosure || "announcement").toLowerCase()}`}
          onClick={onDismiss}
        >
          ✕
        </button>
      ) : null}
    </article>
  );
}

// ── Container ──────────────────────────────────────────────────────

export interface HomepageAdsProps {
  /** Injected in tests; defaults to the live public endpoint. */
  payloadOverride?: AdPayload | null;
}

export function HomepageAds({ payloadOverride }: HomepageAdsProps = {}) {
  const [payload, setPayload] = useState<AdPayload | null>(payloadOverride ?? null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    if (payloadOverride !== undefined) return;
    const controller = new AbortController();
    // The backend is a separate service that can cold-start; give up rather
    // than leaving a request hanging for the life of the page.
    const timer = setTimeout(() => controller.abort(), AD_FETCH_TIMEOUT_MS);
    (async () => {
      try {
        const res = await fetch(buildApiUrl(PUBLIC_ADS_ENDPOINT), {
          signal: controller.signal,
          // Public, uncredentialed: keeps the response cacheable and avoids
          // sending portal cookies to a cross-origin request.
          credentials: "omit",
        });
        if (!res.ok) return;
        const data = (await res.json()) as PublicAdsResponse;
        const next = data?.advertisement ?? null;
        // Ignore anything that is not a usable payload; a malformed body must
        // leave `payload` null so nothing renders.
        if (next && typeof next === "object" && (next.popup || next.banner)) {
          setPayload(next);
        }
      } catch (_err) {
        // Never let an advertisement failure affect the homepage: on abort,
        // timeout, network error, non-2xx or invalid JSON, payload stays null
        // and neither the popup nor the banner is rendered.
      } finally {
        clearTimeout(timer);
      }
    })();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [payloadOverride]);

  const popup = payload?.popup ?? null;
  // The public API never sends preview payloads; honoured only for parity with
  // site-ads.js so a preview surface would not write dismissal state.
  const isPreview = Boolean(payload?.preview);

  useEffect(() => {
    if (!popup) return;
    const key = popupDismissalKey(popup.id, popup.v);
    const show =
      isPreview ||
      shouldShowPopup(popup, {
        localValue: storageGet(window.localStorage, key),
        sessionValue: storageGet(window.sessionStorage, key),
        now: Date.now(),
      });
    if (!show) return;
    setPopupOpen(true);
    if (!isPreview && popup.frequency === "once_per_session") {
      storageSet(window.sessionStorage, key, "1");
    }
  }, [popup, isPreview]);

  const closePopup = useCallback(() => {
    setPopupOpen(false);
    if (popup && !isPreview) {
      storageSet(
        window.localStorage,
        popupDismissalKey(popup.id, popup.v),
        String(Date.now())
      );
    }
  }, [popup, isPreview]);

  const banner = payload?.banner ?? null;
  const bannerHidden = useMemo(() => {
    if (!banner) return true;
    if (bannerDismissed) return true;
    if (isPreview || !banner.dismissible) return false;
    return Boolean(storageGet(window.localStorage, bannerDismissalKey(banner.id, banner.v)));
  }, [banner, bannerDismissed, isPreview]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
    if (banner && !isPreview) {
      storageSet(
        window.localStorage,
        bannerDismissalKey(banner.id, banner.v),
        String(Date.now())
      );
    }
  }, [banner, isPreview]);

  return (
    <>
      {banner && !bannerHidden ? (
        <div className="cwa-ad-banner-slot">
          <AdBannerCard
            banner={banner}
            onDismiss={dismissBanner}
            holdVideo={Boolean(popup && popupOpen)}
          />
        </div>
      ) : null}
      {popup && popupOpen && typeof document !== "undefined"
        ? createPortal(<AdPopupDialog popup={popup} onClose={closePopup} />, document.body)
        : null}
    </>
  );
}
