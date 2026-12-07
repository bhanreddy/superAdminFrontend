import type {
  PlaybookLanguage,
  SchoolSlide,
} from '../../../school-pitch/decks';

const previews = {
  en: {
    cover: require('../../../../public/school-pitch/previews/en/cover.jpg'),
    copilot: require('../../../../public/school-pitch/previews/en/copilot.jpg'),
    voice: require('../../../../public/school-pitch/previews/en/voice.jpg'),
    parent: require('../../../../public/school-pitch/previews/en/parent.jpg'),
    recovery: require('../../../../public/school-pitch/previews/en/recovery.jpg'),
    bus: require('../../../../public/school-pitch/previews/en/bus.jpg'),
    exams: require('../../../../public/school-pitch/previews/en/exams.jpg'),
    paper: require('../../../../public/school-pitch/previews/en/paper.jpg'),
    adopt: require('../../../../public/school-pitch/previews/en/adopt.jpg'),
    close: require('../../../../public/school-pitch/previews/en/close.jpg'),
  },
  te: {
    cover: require('../../../../public/school-pitch/previews/te/cover.jpg'),
    copilot: require('../../../../public/school-pitch/previews/te/copilot.jpg'),
    voice: require('../../../../public/school-pitch/previews/te/voice.jpg'),
    parent: require('../../../../public/school-pitch/previews/te/parent.jpg'),
    recovery: require('../../../../public/school-pitch/previews/te/recovery.jpg'),
    bus: require('../../../../public/school-pitch/previews/te/bus.jpg'),
    exams: require('../../../../public/school-pitch/previews/te/exams.jpg'),
    paper: require('../../../../public/school-pitch/previews/te/paper.jpg'),
    adopt: require('../../../../public/school-pitch/previews/te/adopt.jpg'),
    close: require('../../../../public/school-pitch/previews/te/close.jpg'),
  },
};

export function nativeChapterPreview(
  slide: SchoolSlide,
  language: PlaybookLanguage
) {
  const chapter =
    slide.feature ?? (slide.visual === 'feature' ? 'cover' : slide.visual);
  return previews[language][chapter];
}
