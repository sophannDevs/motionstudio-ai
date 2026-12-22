// Plays voice takes from the project (DEV-141), shared by the Voiceover screen and AI Studio.
import { useEffect, useRef, useState } from 'react';

const mediaUrl = (session: string, assetId: string) => `ms-media://${session}/asset/${encodeURIComponent(assetId)}`;

/** One shared player, so only one take sounds at a time; "Play all" walks the approved takes in order. */
export function usePlayer(session: string) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const playlist = useRef<string[]>([]);
  useEffect(() => () => audio.current?.pause(), []);
  const playAsset = (assetId: string, rest: string[] = []) => {
    audio.current?.pause();
    const a = new Audio(mediaUrl(session, assetId));
    audio.current = a;
    playlist.current = rest;
    setPlaying(assetId);
    a.onended = () => {
      const next = playlist.current.shift();
      if (next) playAsset(next, playlist.current);
      else setPlaying(null);
    };
    a.onerror = () => setPlaying(null);
    void a.play().catch(() => setPlaying(null));
  };
  const stop = () => {
    playlist.current = [];
    audio.current?.pause();
    setPlaying(null);
  };
  return { playing, playAsset, stop };
}
