import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAudioPlayer } from "./AudioPlayerContext";
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, X, ChevronUp, Shuffle, Repeat, Minimize2, Maximize2 } from "lucide-react";

function formatTime(s: number): string {
  if (!s || !isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function AudioPlayer() {
  const {
    currentTrack, isPlaying, currentTime, duration,
    volume, togglePlay, seek, setVolume, playNext, playPrev,
    isShuffled, repeatMode, setIsShuffled, setRepeatMode, closePlayer,
  } = useAudioPlayer();
  const [expanded, setExpanded] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [muted, setMuted] = useState(false);
  const [prevVolume, setPrevVolume] = useState(0.8);

  if (!currentTrack) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seek(pct * duration);
  }

  function toggleMute() {
    if (muted) {
      setVolume(prevVolume);
      setMuted(false);
    } else {
      setPrevVolume(volume);
      setVolume(0);
      setMuted(true);
    }
  }

  // Full-screen player
  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <div className="flex items-center justify-between p-4">
          <button onClick={() => setExpanded(false)} className="p-2 rounded-full hover:bg-accent">
            <X className="h-5 w-5" />
          </button>
          <span className="text-xs uppercase tracking-widest text-muted-foreground">Now Playing</span>
          <div className="w-9" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-8 max-w-lg mx-auto w-full">
          {/* Cover */}
          <div className="w-full max-w-sm aspect-square rounded-2xl overflow-hidden bg-surface-elevated shadow-lift mb-10">
            {currentTrack.cover_url ? (
              <img src={currentTrack.cover_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-surface-elevated" />
            )}
          </div>

          {/* Info */}
          <div className="w-full text-center mb-8">
            <h2 className="text-xl font-display font-bold truncate">{currentTrack.title}</h2>
            {currentTrack.artistUsername ? (
              <Link
                to="/u/$username"
                params={{ username: currentTrack.artistUsername }}
                onClick={() => setExpanded(false)}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {currentTrack.artist}
              </Link>
            ) : (
              <p className="text-sm text-muted-foreground">{currentTrack.artist}</p>
            )}
          </div>

          {/* Seek bar */}
          <div className="w-full mb-2">
            <div className="h-1.5 bg-surface-elevated rounded-full cursor-pointer group" onClick={handleSeek}>
              <div
                className="h-full bg-primary rounded-full relative transition-all"
                style={{ width: `${progress}%` }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 h-4 w-4 rounded-full bg-primary opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="flex justify-between mt-1.5 text-xs text-muted-foreground tabular-nums">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-6 mt-4">
            <button onClick={() => setIsShuffled(!isShuffled)} className={`p-2 rounded-full transition-colors ${isShuffled ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
              <Shuffle className="h-5 w-5" />
            </button>
            <button onClick={playPrev} className="p-3 rounded-full hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
              <SkipBack className="h-6 w-6" />
            </button>
            <button
              onClick={() => togglePlay()}
              className="h-16 w-16 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-lift hover:scale-105 transition-transform"
            >
              {isPlaying ? <Pause className="h-7 w-7" /> : <Play className="h-7 w-7 ml-1" />}
            </button>
            <button onClick={playNext} className="p-3 rounded-full hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
              <SkipForward className="h-6 w-6" />
            </button>
            <button onClick={() => setRepeatMode(repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off')} className={`p-2 rounded-full transition-colors relative ${repeatMode !== 'off' ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}>
              <Repeat className="h-5 w-5" />
              {repeatMode === 'one' && <span className="absolute -top-1 -right-1 text-[9px] font-bold bg-primary text-primary-foreground rounded-full w-3.5 h-3.5 flex items-center justify-center">1</span>}
            </button>
          </div>

          {/* Volume */}
          <div className="flex items-center gap-3 mt-8 w-full max-w-xs">
            <button onClick={toggleMute} className="text-muted-foreground hover:text-foreground">
              {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <div
              className="flex-1 h-1 bg-surface-elevated rounded-full cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setVolume(pct);
                setMuted(false);
              }}
            >
              <div className="h-full bg-muted-foreground rounded-full" style={{ width: `${volume * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (minimized) {
    return (
      <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-8 z-50 flex items-center gap-2">
        <div className="bg-surface-elevated rounded-full p-1.5 shadow-xl border border-border flex items-center gap-2">
          <button
            onClick={() => setExpanded(true)}
            className="h-12 w-12 rounded-full overflow-hidden relative group shrink-0"
          >
            {currentTrack.cover_url ? (
              <img src={currentTrack.cover_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-muted" />
            )}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center">
              <ChevronUp className="h-5 w-5 text-white" />
            </div>
          </button>
          
          <button
            onClick={() => togglePlay()}
            className="h-10 w-10 rounded-full bg-primary text-primary-foreground grid place-items-center shrink-0 hover:scale-105 transition-transform"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>
          
          <button 
            onClick={() => setMinimized(false)}
            className="h-10 w-10 rounded-full hover:bg-accent grid place-items-center text-muted-foreground hover:text-foreground transition-colors"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button 
            onClick={closePlayer}
            className="h-10 w-10 rounded-full hover:bg-destructive/10 grid place-items-center text-muted-foreground hover:text-destructive transition-colors mr-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Mini player
  return (
    <div className="fixed bottom-16 lg:bottom-0 inset-x-0 z-50 bg-surface-elevated border-t border-border">
      {/* Progress bar on top */}
      <div className="h-1 bg-background cursor-pointer" onClick={handleSeek}>
        <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
      </div>

      <div className="flex items-center gap-3 px-3 h-16 max-w-screen-2xl mx-auto">
        {/* Cover + info */}
        <button onClick={() => setExpanded(true)} className="flex items-center gap-3 flex-1 min-w-0">
          <div className="h-10 w-10 rounded-lg overflow-hidden bg-surface-elevated shrink-0">
            {currentTrack.cover_url && (
              <img src={currentTrack.cover_url} alt="" className="w-full h-full object-cover" />
            )}
          </div>
          <div className="min-w-0 text-left">
            <p className="text-sm font-medium truncate">{currentTrack.title}</p>
            <p className="text-xs text-muted-foreground truncate">{currentTrack.artist}</p>
          </div>
          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 hidden sm:block" />
        </button>

        {/* Controls */}
        <div className="flex items-center gap-1">
          <button onClick={playPrev} className="p-2 rounded-full hover:bg-accent text-muted-foreground hover:text-foreground hidden sm:block">
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            onClick={() => togglePlay()}
            className="h-10 w-10 rounded-full bg-primary text-primary-foreground grid place-items-center"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>
          <button onClick={playNext} className="p-2 rounded-full hover:bg-accent text-muted-foreground hover:text-foreground hidden sm:block">
            <SkipForward className="h-4 w-4" />
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); setMinimized(true); }}
            className="p-2 rounded-full hover:bg-accent text-muted-foreground hover:text-foreground md:hidden"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); closePlayer(); }}
            className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Time + Volume (desktop) */}
        <div className="hidden md:flex items-center gap-3 w-48 justify-end">
          <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
          <button onClick={toggleMute} className="text-muted-foreground hover:text-foreground shrink-0">
            {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <div
            className="w-20 h-1 bg-surface-elevated rounded-full cursor-pointer shrink-0"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              setVolume(pct);
              setMuted(false);
            }}
          >
            <div className="h-full bg-muted-foreground rounded-full" style={{ width: `${volume * 100}%` }} />
          </div>
          <button 
            onClick={() => setMinimized(true)}
            className="p-1.5 ml-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent shrink-0 transition-colors"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
          <button 
            onClick={closePlayer}
            className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
