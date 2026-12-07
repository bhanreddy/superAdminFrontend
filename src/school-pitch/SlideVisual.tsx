import React from 'react';
import FeatureDemo from './FeatureDemo';
import {
  adminExamples,
  words,
  type PlaybookLanguage,
  type SchoolSlide,
} from './decks';

type Props = {
  slide: SchoolSlide;
  language: PlaybookLanguage;
  contact: string;
};
const media = '/school-pitch/';

export function SlideVisual({ slide, language, contact }: Props) {
  const t = (en: string, te: string) => words(en, te)[language];
  switch (slide.visual) {
    case 'cover':
      return (
        <section className="sp-admin">
          <header>
            <strong>
              {t('Principal overview', 'ప్రధానోపాధ్యాయుల డ్యాష్‌బోర్డ్')}
            </strong>
            <span>{adminExamples.sample[language]}</span>
          </header>
          <dl>
            <div>
              <dt>{adminExamples.present[language]}</dt>
              <dd>
                184 <small>/ 200</small>
              </dd>
            </div>
            <div>
              <dt>{adminExamples.collected[language]}</dt>
              <dd>₹48,500</dd>
            </div>
            <div>
              <dt>{adminExamples.pending[language]}</dt>
              <dd>1</dd>
            </div>
          </dl>
        </section>
      );
    case 'adopt':
      return (
        <figure className="sp-adoption">
          <img
            src={media + 'classroom.jpg'}
            width={1280}
            height={960}
            alt=""
            loading="lazy"
          />
          <ol className="sp-plan">
            {slide.steps.map((step) => (
              <li key={step.en}>{step[language]}</li>
            ))}
          </ol>
        </figure>
      );
    case 'close':
      return (
        <div className="sp-invite">
          <img
            src={media + 'fees.jpg'}
            width={1542}
            height={617}
            alt={t(
              'Demo view of a student fee balance',
              'విద్యార్థి ఫీజు బకాయి నమూనా స్క్రీన్'
            )}
          />
          <div className="sp-close-actions">
            <a href={contact} target="_blank" rel="noreferrer">
              {t('Book a SchoolIMS walkthrough', 'SchoolIMS డెమో బుక్ చేయండి')}{' '}
              ↗
            </a>
            <a
              href={new URL('/pricing', contact).href}
              target="_blank"
              rel="noreferrer"
            >
              {t('See published plans', 'ప్రస్తుత ప్లాన్లు చూడండి')} ↗
            </a>
          </div>
        </div>
      );
    case 'feature':
      return slide.feature ? (
        <FeatureDemo feature={slide.feature} language={language} />
      ) : null;
  }
}
