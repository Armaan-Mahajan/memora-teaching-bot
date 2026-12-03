import React from 'react';
import { Composition } from 'remotion';
import { Reel as TimesI, DURATION as TimesIDur } from './reels/times-i/Reel';

// One <Composition> per reel. Planned reels will be registered by a tool (like the outreach bot's register_reels.py);
// for now the pilot is listed by hand.
export const Root: React.FC = () => <>
  <Composition id="times-i" component={TimesI} durationInFrames={Math.round(TimesIDur * 30)} fps={30} width={1080} height={1920} />
</>;
