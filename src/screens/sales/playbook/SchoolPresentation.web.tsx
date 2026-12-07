import React from 'react';
import PitchPlayer from '../../../school-pitch/PitchPlayer';
import type { SalesTrackId } from '../../../school-pitch/decks';

export default function SchoolPresentation({
  trackId,
  reducedMotion,
  onClose,
}: {
  trackId: SalesTrackId;
  reducedMotion: boolean;
  onClose: () => void;
}) {
  return (
    <PitchPlayer
      track={trackId}
      reducedMotion={reducedMotion}
      onClose={onClose}
      contact="https://schoolims.nexsyrus.com/contact"
    />
  );
}
