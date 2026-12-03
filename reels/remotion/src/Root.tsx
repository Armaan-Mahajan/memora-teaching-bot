import React from 'react';
import { Composition } from 'remotion';
import { REELS } from './reels';   // written by tools/register_reels.py: one entry per src/reels/<slug>/Reel.tsx

export const Root: React.FC = () => <>
  {REELS.map(r => <Composition key={r.slug} id={r.slug} component={r.Component} durationInFrames={Math.round(r.duration * 30)}
    fps={30} width={1080} height={1920} />)}
</>;
