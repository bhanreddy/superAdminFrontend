import React, { useState } from 'react';
import { words, type FeatureId, type PlaybookLanguage } from './decks';
import { featureDemos, paperQuestions } from './featureDemos';

const media = '/school-pitch/';
const pictureLabels = {
  'parent.jpg': words(
    'SchoolIMS parent app home screen',
    'SchoolIMS పేరెంట్ యాప్ హోమ్ స్క్రీన్'
  ),
  'parent-language.jpg': words(
    'Parent app language selector, Diary, Announcements and Complaints',
    'పేరెంట్ యాప్ భాష ఎంపిక, డైరీ, ప్రకటనలు, ఫిర్యాదులు'
  ),
  'bus-map.jpg': words(
    'SchoolIMS transport map showing a route and stop markers',
    'రూట్, స్టాప్‌లు చూపించే SchoolIMS బస్సు మ్యాప్'
  ),
  'exam-chart.jpg': words(
    'SchoolIMS Exam Intelligence subject performance chart',
    'SchoolIMS పరీక్షల సబ్జెక్టు ఫలితాల చార్ట్'
  ),
  'exam-history.jpg': words(
    'SchoolIMS Exam Intelligence result comparison chart',
    'SchoolIMS పరీక్షల ఫలితాల పోలిక చార్ట్'
  ),
};

const pictureSizes = {
  'parent.jpg': { width: 1038, height: 1781 },
  'parent-language.jpg': { width: 1038, height: 1280 },
  'bus-map.jpg': { width: 893, height: 365 },
  'exam-chart.jpg': { width: 763, height: 396 },
  'exam-history.jpg': { width: 1525, height: 301 },
};

export default function FeatureDemo({
  feature,
  language,
}: {
  feature: FeatureId;
  language: PlaybookLanguage;
}) {
  const demo = featureDemos[feature];
  const [index, setIndex] = useState(0);
  const step = demo.steps[index];
  const picture = step.picture ?? demo.image;
  const t = (en: string, te: string) => words(en, te)[language];
  return (
    <section className={`sp-demo sp-demo-${feature}`}>
      <header className="sp-demo-head">
        <span>SchoolIMS</span>
        <small>
          {t(
            'Interactive preview · sample data',
            'ఇంటరాక్టివ్ ప్రివ్యూ · నమూనా వివరాలు'
          )}
        </small>
      </header>
      <div
        className="sp-demo-controls"
        role="group"
        aria-label={t('Demo steps', 'డెమో దశలు')}
      >
        {demo.steps.map((item, position) => (
          <button
            type="button"
            key={item.label.en}
            aria-pressed={position === index}
            onClick={(event) => {
              event.currentTarget
                .closest('section')
                ?.querySelector('audio')
                ?.pause();
              setIndex(position);
            }}
          >
            {item.label[language]}
          </button>
        ))}
      </div>
      <div className={`sp-demo-frame ${picture ? 'has-picture' : ''}`}>
        {picture && (
          <figure className="sp-demo-image">
            <img
              src={media + picture}
              {...pictureSizes[picture]}
              alt={pictureLabels[picture][language]}
              draggable={false}
            />
            {feature === 'exams' && (
              <figcaption>
                {t('Product screen', 'ఉత్పత్తి స్క్రీన్')}
              </figcaption>
            )}
            {feature === 'bus' && (
              <>
                <span
                  aria-hidden="true"
                  className={`sp-route-marker ${
                    index === 1 ? 'sp-stop-reached' : ''
                  }`}
                />
                <figcaption>
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noreferrer"
                  >
                    © OpenStreetMap contributors
                  </a>
                </figcaption>
              </>
            )}
          </figure>
        )}
        <div className="sp-demo-reading" aria-live="polite">
          <div className="sp-demo-result" data-step={index} key={index}>
            <h2 lang={feature === 'parent' ? 'te' : undefined}>
              {step.title[language]}
            </h2>
            <p lang={feature === 'parent' ? 'te' : undefined}>
              {step.text[language]}
            </p>
            {step.details && (
              <dl>
                {step.details.map(([label, value]) => (
                  <div key={label.en}>
                    <dt>{label[language]}</dt>
                    <dd>{value[language]}</dd>
                  </div>
                ))}
              </dl>
            )}
            {step.audio && (
              <div className="sp-demo-audio">
                <span>{step.audioLabel?.[language]}</span>
                <audio
                  src={media + step.audio}
                  aria-label={step.audioLabel?.[language]}
                  controls
                  preload="none"
                />
              </div>
            )}
            {step.paper && (
              <div className={`sp-paper sp-paper-${step.paper}`}>
                {step.paper === 'science' && (
                  <img
                    src={media + 'paper-circuit.png'}
                    width={720}
                    height={270}
                    alt={t(
                      'A circuit with a battery, bulb and an open switch',
                      'బ్యాటరీ, బల్బు, తెరిచి ఉన్న స్విచ్‌తో సర్క్యూట్'
                    )}
                  />
                )}
                {paperQuestions[step.paper].map((line) => (
                  <p key={line.en}>{line[language]}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
