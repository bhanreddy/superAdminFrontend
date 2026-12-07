'use client';

import React, {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { salesDecks, type SalesTrackId, type PlaybookLanguage } from './decks';
import ChapterWall, { chapterPreview } from './ChapterWall';
import { SlideVisual } from './SlideVisual';
import { initialSession, pitchSession } from './session';
import { pitchStyles } from './pitchStyles';
import { chapterStyles } from './chapterStyles';

interface Props {
  track: SalesTrackId;
  reducedMotion: boolean;
  contact: string;
  onClose: () => void;
}

function subscribeFullscreen(update: () => void) {
  document.addEventListener('fullscreenchange', update);
  return () => document.removeEventListener('fullscreenchange', update);
}

export default function PitchPlayer({
  track,
  reducedMotion,
  contact,
  onClose,
}: Props) {
  const slides = salesDecks[track];
  const [session, dispatch] = useReducer(pitchSession, initialSession);
  const [language, setLanguage] = useState<PlaybookLanguage>('en');
  const [flight, setFlight] = useState<{
    index: number;
    reverse: boolean;
  } | null>(null);
  const screenMode = useSyncExternalStore(
    subscribeFullscreen,
    () =>
      document.fullscreenElement
        ? 'active'
        : document.fullscreenEnabled
        ? 'available'
        : 'unsupported',
    () => 'unsupported'
  );
  const { index, recommended, replay, completed } = session;
  const slide = index === null ? null : slides[index];
  const showingSlide =
    slide ?? (flight && !flight.reverse ? slides[flight.index] : null);

  const dialog = useRef<HTMLDialogElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const well = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const ghost = useRef<HTMLImageElement>(null);
  const swap = useRef<(() => void) | null>(null);
  const motion = useRef<typeof import('./chapterMotion') | null>(null);
  const ownedFullscreen = useRef(false);
  const touched = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const t = (en: string, te: string) => (language === 'en' ? en : te);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      swap.current = null;
      element?.close();
      if (ownedFullscreen.current && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    let active = true;
    // Warm the camera module after the wall has painted. Quick input can use a direct flight.
    if (!motion.current)
      void import('./chapterMotion')
        .then((module) => {
          if (active) motion.current = module;
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!touched.current) return;
    if (index !== null) {
      well.current?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    } else {
      const target = home.current?.querySelector<HTMLButtonElement>(
        `[data-chapter="${recommended}"]`
      );
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({
        block: 'nearest',
        behavior: reducedMotion ? 'instant' : 'smooth',
      });
    }
  }, [index, recommended, reducedMotion]);

  useLayoutEffect(() => {
    if (home.current) home.current.inert = Boolean(flight || slide);
    if (well.current) well.current.inert = Boolean(flight || !slide);
  }, [flight, slide]);

  useLayoutEffect(() => {
    if (!flight) return;
    const commit = swap.current;
    const finish = () => {
      if (swap.current === commit) commit?.();
    };
    const surface = well.current;
    if (!surface || reducedMotion) {
      finish();
      return;
    }

    const picture = home.current?.querySelector<HTMLImageElement>(
      `[data-chapter="${flight.index}"] .sp-chapter-art img`
    );
    const target =
      art.current?.querySelector('.sp-adoption img') ??
      art.current?.firstElementChild;
    const viewport = room.current?.getBoundingClientRect();
    const preview = ghost.current;
    const camera = motion.current;
    if (!flight.reverse) surface.scrollTop = 0;
    picture?.parentElement?.scrollIntoView({
      block: 'nearest',
      behavior: 'instant',
    });

    const duration = flight.reverse ? 480 : 550;
    const options = {
      duration,
      easing: 'cubic-bezier(.28,.72,.22,1)',
      fill: 'both',
    } as const;
    const animations: Animation[] = [];
    const fade = (element: Element | null, points: [number, number][]) => {
      if (!element) return;
      const frames = points.map(([offset, opacity]) => ({
        offset: flight.reverse ? 1 - offset : offset,
        opacity,
      }));
      if (flight.reverse) frames.reverse();
      const animation = element.animate(frames, options);
      animations.push(animation);
      return animation;
    };
    const primary = fade(surface, [
      [0, 0],
      [0.09, 0],
      [0.83, 1],
      [1, 1],
    ]);
    // Clear the outgoing text before revealing the new heading.
    fade(home.current, [
      [0, 1],
      [0.42, 0],
      [1, 0],
    ]);
    fade(heading.current?.parentElement ?? null, [
      [0, 0],
      [0.46, 0],
      [0.87, 1],
      [1, 1],
    ]);

    // A small or scrolled stage uses the same continuous reveal without moving an off-screen image.
    if (
      camera &&
      preview &&
      picture?.naturalWidth &&
      picture.complete &&
      target &&
      viewport
    ) {
      const visible = (box: DOMRect) =>
        box.height > 0 &&
        box.width > 0 &&
        box.top >= viewport.top - 4 &&
        box.bottom <= viewport.bottom + 4;
      const tileBounds = picture.getBoundingClientRect();
      const panelBounds = target.getBoundingClientRect();
      if (visible(tileBounds) && visible(panelBounds)) {
        const ratio = picture.naturalWidth / picture.naturalHeight;
        const tile = camera.fitPreview(tileBounds, ratio);
        const panel = camera.fitPreview(panelBounds, ratio);
        Object.assign(preview.style, {
          visibility: 'visible',
          width: panel.width + 'px',
          height: panel.height + 'px',
          top: panel.top + 'px',
          left: panel.left + 'px',
        });
        const tileOpacity = flight.reverse ? [0, 0, 1] : [0, 0];
        animations.push(
          picture.animate(
            tileOpacity.map((opacity) => ({ opacity })),
            options
          )
        );
        animations.push(
          preview.animate(
            camera.previewPath(tile, panel, flight.reverse),
            options
          )
        );
        fade(target, [
          [0, 0],
          [0.54, 0],
          [0.88, 1],
          [1, 1],
        ]);
      }
    }
    if (primary) primary.onfinish = finish;
    const fallback = window.setTimeout(finish, duration + 160);
    document.addEventListener('fullscreenchange', finish);
    window.addEventListener('resize', finish);
    return () => {
      window.clearTimeout(fallback);
      animations.forEach((animation) => animation.cancel());
      document.removeEventListener('fullscreenchange', finish);
      window.removeEventListener('resize', finish);
    };
  }, [flight, reducedMotion]);

  function transition(target: number, reverse: boolean, commit: () => void) {
    if (swap.current) return;
    dialog.current?.querySelector('audio')?.pause();
    touched.current = true;
    if (reducedMotion || typeof Element.prototype.animate !== 'function') {
      commit();
      return;
    }
    swap.current = () => {
      swap.current = null;
      commit();
      setFlight(null);
    };
    setFlight({ index: target, reverse });
  }

  function openChapter(target: number) {
    transition(target, false, () => dispatch({ type: 'open', index: target }));
  }

  function returnHome(complete = false, previous = false) {
    if (index === null) return;
    transition(index, true, () =>
      dispatch({ type: 'home', complete, previous })
    );
  }

  function advance() {
    if (swap.current) return;
    if (!slide) openChapter(recommended);
    else returnHome(true);
  }

  function replaySlide() {
    if (swap.current || !slide) return;
    dialog.current?.querySelector('audio')?.pause();
    dispatch({ type: 'replay' });
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        ownedFullscreen.current = true;
        await document.documentElement.requestFullscreen();
      }
    } catch {
      ownedFullscreen.current = false;
    }
  }

  return (
    <dialog
      ref={dialog}
      className="sp-dialog"
      aria-label={t('SchoolIMS presentation', 'SchoolIMS ప్రెజెంటేషన్')}
      data-transition={
        flight ? (flight.reverse ? 'returning' : 'entering') : undefined
      }
      onCancel={(event) => {
        event.preventDefault();
        if (swap.current) swap.current();
        else if (slide) returnHome();
        else onClose();
      }}
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          (event.target as HTMLElement).closest(
            'input,textarea,select,audio,[contenteditable=true]'
          )
        )
          return;
        switch (event.key) {
          case 'ArrowRight':
          case 'PageDown':
            advance();
            break;
          case 'ArrowLeft':
          case 'PageUp':
            if (slide) returnHome(false, true);
            else if (recommended > 0) openChapter(recommended - 1);
            break;
          case 'Home':
            returnHome();
            break;
          case 'End':
            if (!slide) openChapter(slides.length - 1);
            else returnHome();
            break;
          case 'r':
          case 'R':
            replaySlide();
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      <style>{pitchStyles + chapterStyles}</style>
      <header className="sp-bar">
        <strong>SchoolIMS</strong>
        <div className="sp-tools">
          <button
            onClick={() =>
              setLanguage((current) => (current === 'en' ? 'te' : 'en'))
            }
          >
            {t('తెలుగు', 'English')}
          </button>
          {slide && (
            <button
              aria-label={t('Replay slide', 'స్లైడ్ మళ్లీ చూడండి')}
              title="Replay (R)"
              onClick={replaySlide}
            >
              ↻
            </button>
          )}
          {screenMode !== 'unsupported' && (
            <button
              aria-label={
                screenMode === 'active'
                  ? 'Exit full screen'
                  : 'Enter full screen'
              }
              onClick={toggleFullscreen}
            >
              ⛶
            </button>
          )}
          <button
            aria-label={t('Exit presentation', 'ప్రెజెంటేషన్ ముగించండి')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
      </header>

      <div ref={room} className="sp-room">
        <div
          ref={home}
          className={`sp-home-layer ${slide && !flight ? 'sp-offstage' : ''}`}
          aria-hidden={!!slide}
        >
          <ChapterWall
            track={track}
            slides={slides}
            session={session}
            language={language}
            openChapter={openChapter}
            intro={!reducedMotion}
          />
        </div>
        <div
          ref={well}
          className={`sp-well sp-slide-layer ${
            showingSlide ? '' : 'sp-offstage'
          }`}
          aria-hidden={!slide}
          onTouchStart={(event) => {
            const point = event.touches[0];
            touch.current =
              event.touches.length === 1 &&
              !(event.target as HTMLElement).closest('a,button,audio,input')
                ? { x: point.clientX, y: point.clientY }
                : null;
          }}
          onTouchCancel={() => {
            touch.current = null;
          }}
          onTouchEnd={(event) => {
            const start = touch.current;
            touch.current = null;
            const point = event.changedTouches[0];
            if (!start || !point || event.touches.length) return;
            const dx = point.clientX - start.x,
              dy = point.clientY - start.y;
            if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 2) {
              if (dx < 0) advance();
              else returnHome(false, true);
            }
          }}
        >
          <div className="sp-stage">
            {showingSlide && (
              <article
                key={showingSlide.id + '-' + replay}
                lang={language}
                className={`sp-slide ${track} ${showingSlide.visual} ${
                  reducedMotion ? '' : 'sp-motion'
                }`}
              >
                <div className="sp-copy">
                  <p className="sp-eyebrow">{showingSlide.chapter[language]}</p>
                  <h1 ref={heading} tabIndex={-1} className="sp-title">
                    {showingSlide.title[language]}
                  </h1>
                  <p className="sp-body">{showingSlide.body[language]}</p>
                </div>
                <div ref={art} className="sp-art">
                  <SlideVisual
                    slide={showingSlide}
                    language={language}
                    contact={contact}
                  />
                </div>
              </article>
            )}
          </div>
        </div>
      </div>

      <footer className="sp-foot">
        {slide && index !== null ? (
          <>
            <button
              onClick={() => returnHome()}
              aria-label={t(
                'Return to chapter wall',
                'అంశాల జాబితాకు వెళ్లండి'
              )}
            >
              ⌂ {t('Chapters', 'అంశాలు')}
            </button>
            <span className="sp-count">
              {index + 1} / {slides.length}
            </span>
            <button className="sp-next" onClick={advance}>
              {index === slides.length - 1
                ? t('Finish', 'ముగించు')
                : t('Next', 'తదుపరి')}{' '}
              →
            </button>
          </>
        ) : (
          <span className="sp-count">
            {completed.length === slides.length
              ? t('Presentation complete', 'ప్రెజెంటేషన్ పూర్తయింది')
              : t('Choose any chapter', 'ఏ అంశాన్నైనా ఎంచుకోండి')}
          </span>
        )}
      </footer>
      {flight && (
        <img
          key={flight.index}
          ref={ghost}
          className="sp-flight"
          src={chapterPreview(slides[flight.index], language)}
          alt=""
          aria-hidden="true"
        />
      )}
    </dialog>
  );
}
