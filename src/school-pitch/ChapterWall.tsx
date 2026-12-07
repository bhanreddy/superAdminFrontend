import React from 'react';
import {
  trackHeadlines,
  trackNames,
  type PlaybookLanguage,
  type SalesTrackId,
  type SchoolSlide,
} from './decks';
import type { PitchSession } from './session';

export function chapterPreview(slide: SchoolSlide, language: PlaybookLanguage) {
  return `/school-pitch/previews/${language}/${
    slide.feature ?? slide.visual
  }.jpg`;
}

export default function ChapterWall({
  track,
  slides,
  session,
  language,
  openChapter,
  intro,
}: {
  track: SalesTrackId;
  slides: SchoolSlide[];
  session: PitchSession;
  language: PlaybookLanguage;
  openChapter: (index: number) => void;
  intro: boolean;
}) {
  const { recommended, completed } = session;
  const t = (en: string, te: string) => (language === 'en' ? en : te);
  return (
    <section
      className={`sp-wall ${intro ? 'sp-wall-intro' : ''} ${track}`}
      lang={language}
    >
      <div className="sp-wall-head">
        <div>
          <p className="sp-wall-track">{trackNames[track][language]}</p>
          <h1>{trackHeadlines[track][language]}</h1>
        </div>
        <div className="sp-wall-actions">
          <span aria-live="polite">
            {completed.length} / {slides.length} {t('completed', 'పూర్తయ్యాయి')}
          </span>
          <button
            className="sp-wall-start"
            onClick={() => openChapter(recommended)}
          >
            {completed.length === slides.length
              ? t('Revisit chapter 1', 'మొదటి అంశం మళ్లీ చూడండి')
              : completed.length
              ? t('Continue', 'కొనసాగించండి')
              : t('Start presentation', 'ప్రెజెంటేషన్ మొదలు')}{' '}
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
      <nav aria-label={t('Chapters', 'అంశాలు')} className="sp-chapters">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            data-chapter={index}
            style={{ '--chapter': index } as React.CSSProperties}
            aria-current={index === recommended || undefined}
            onClick={() => openChapter(index)}
          >
            <span className="sp-chapter-art" aria-hidden="true">
              <img
                src={chapterPreview(slide, language)}
                alt=""
                draggable={false}
              />
            </span>
            <span className="sp-chapter-meta">
              <span>{String(index + 1).padStart(2, '0')}</span>
              {completed.includes(index) && (
                <span
                  title={t('Completed', 'పూర్తయింది')}
                  aria-label={t('Completed', 'పూర్తయింది')}
                >
                  ✓
                </span>
              )}
            </span>
            <span className="sp-chapter-title">{slide.title[language]}</span>
          </button>
        ))}
      </nav>
    </section>
  );
}
