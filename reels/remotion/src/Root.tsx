import React from 'react';
import { Composition } from 'remotion';
import { REELS } from './reels';   // written by tools/register_reels.py: one entry per src/reels/<slug>/Reel.tsx
import { shellWindows } from './kit';

// `windows`: when the shell is mid-animation (title swap, end-card fade, the cold open's rewind) or the 3D moment is on. Scenes ignore it; tools/stills.mjs reads it
// (composition props) to refuse a carousel slide, image or thumbnail that would catch two states at once.
export const Root: React.FC = () => <>
  {REELS.map(r => <Composition key={r.slug} id={r.slug} component={r.Component as React.FC<{ windows?: unknown }>}
    defaultProps={{ windows: shellWindows(r.revealAt, r.endAt, r.moment, r.cold) }}
    durationInFrames={Math.round(r.duration * 30)} fps={30} width={1080} height={1920} />)}
</>;
