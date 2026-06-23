import { createContext, useContext, useState, useRef, useCallback, useEffect, type ReactNode } from "react";

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  artistUsername: string | null;
  cover_url: string | null;
  audio_url: string;
  duration_seconds: number | null;
}

interface AudioPlayerState {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  queue: AudioTrack[];
  isShuffled: boolean;
  repeatMode: 'off' | 'all' | 'one';
}

interface AudioPlayerActions {
  play: (track: AudioTrack) => void;
  pause: () => void;
  resume: () => void;
  togglePlay: (track?: AudioTrack) => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  playNext: () => void;
  playPrev: () => void;
  addToQueue: (track: AudioTrack) => void;
  clearQueue: () => void;
  isCurrentTrack: (trackId: string) => boolean;
  setIsShuffled: (shuffled: boolean) => void;
  setRepeatMode: (mode: 'off' | 'all' | 'one') => void;
  closePlayer: () => void;
}

type AudioContextType = AudioPlayerState & AudioPlayerActions;

const AudioPlayerContext = createContext<AudioContextType | null>(null);

export function useAudioPlayer() {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) throw new Error("useAudioPlayer must be used within AudioPlayerProvider");
  return ctx;
}

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [queue, setQueue] = useState<AudioTrack[]>([]);
  const [history, setHistory] = useState<AudioTrack[]>([]);

  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');

  // Create audio element once
  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.8;
    audio.preload = "metadata";
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      setIsPlaying(false);
      
      setRepeatMode((currentRepeat) => {
        if (currentRepeat === 'one') {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return currentRepeat;
        }
        
        setQueue((q) => {
          if (q.length > 0) {
            const [next, ...rest] = q;
            if (currentRepeat === 'all') {
               setCurrentTrack((ct) => {
                 if (ct) return ct;
                 return next;
               });
               // logic for 'all' would require putting current back in queue, 
               // but for simplicity, we just auto-play next.
            }
            setTimeout(() => playTrack(next), 0);
            return rest;
          }
          return q;
        });
        return currentRepeat;
      });
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);


    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.pause();
      audio.src = "";
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playTrack = useCallback((track: AudioTrack) => {
    const audio = audioRef.current;
    if (!audio) return;

    // Save current track to history
    setCurrentTrack((prev) => {
      if (prev) setHistory((h) => [prev, ...h.slice(0, 49)]);
      return track;
    });

    audio.src = track.audio_url;
    audio.load();
    audio.play().catch(() => {});

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artistUsername || track.artist,
        artwork: track.cover_url ? [
          { src: track.cover_url, sizes: '512x512', type: 'image/jpeg' }
        ] : []
      });
    }
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    audioRef.current?.play().catch(() => {});
  }, []);

  const togglePlay = useCallback((track?: AudioTrack) => {
    if (track) {
      if (currentTrack?.id === track.id) {
        if (isPlaying) pause();
        else resume();
      } else {
        playTrack(track);
      }
    } else {
      if (isPlaying) pause();
      else resume();
    }
  }, [currentTrack, isPlaying, pause, resume, playTrack]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (audio) audio.currentTime = time;
  }, []);

  const setVolume = useCallback((vol: number) => {
    const audio = audioRef.current;
    if (audio) audio.volume = vol;
    setVolumeState(vol);
  }, []);

  const playNext = useCallback(() => {
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      setQueue(rest);
      playTrack(next);
    }
  }, [queue, playTrack]);

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (history.length > 0) {
      const [prev, ...rest] = history;
      setHistory(rest);
      if (currentTrack) setQueue((q) => [currentTrack, ...q]);
      playTrack(prev);
    }
  }, [history, currentTrack, playTrack]);

  // Update Media Session handlers when functions change to prevent stale closures
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => resume());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined) seek(details.seekTime);
      });
    }
  }, [resume, pause, playPrev, playNext, seek]);

  const addToQueue = useCallback((track: AudioTrack) => {
    setQueue((q) => [...q, track]);
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const isCurrentTrack = useCallback((trackId: string) => {
    return currentTrack?.id === trackId;
  }, [currentTrack]);

  const closePlayer = useCallback(() => {
    pause();
    setCurrentTrack(null);
    setQueue([]);
    setHistory([]);
    if (audioRef.current) {
      audioRef.current.src = "";
    }
  }, [pause]);

  return (
    <AudioPlayerContext.Provider
      value={{
        currentTrack, isPlaying, currentTime, duration, volume, queue,
        isShuffled, repeatMode, setIsShuffled, setRepeatMode,
        play: playTrack, pause, resume, togglePlay, seek, setVolume,
        playNext, playPrev, addToQueue, clearQueue, isCurrentTrack,
        closePlayer,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
}
