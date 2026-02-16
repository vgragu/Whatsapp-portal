"use client";

import React, { useEffect, useRef, useState } from "react";

interface Props {
  src: string;
  isInbound?: boolean;
}

export default function WhatsAppAudio({ src, isInbound }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const loaded = () => setDuration(audio.duration || 0);
    const time = () => setCurrent(audio.currentTime);

    audio.addEventListener("loadedmetadata", loaded);
    audio.addEventListener("timeupdate", time);
    audio.addEventListener("ended", () => setPlaying(false));

    return () => {
      audio.removeEventListener("loadedmetadata", loaded);
      audio.removeEventListener("timeupdate", time);
    };
  }, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playing) {
      audio.pause();
    } else {
      audio.play();
    }

    setPlaying(!playing);
  };

  const percent =
    duration > 0 ? Math.min((current / duration) * 100, 100) : 0;

  const format = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className={`flex items-center gap-3 px-3 py-2 rounded-full w-[260px]
        ${isInbound ? "bg-[#2A2A2A]" : "bg-[#005C4B]"}`}
    >
      {/* hidden native audio */}
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Play / Pause */}
      <button
        onClick={toggle}
        className="w-9 h-9 rounded-full bg-white flex items-center justify-center"
      >
        {playing ? (
          <svg width="16" height="16" fill="#111">
            <rect x="3" y="2" width="4" height="12" />
            <rect x="9" y="2" width="4" height="12" />
          </svg>
        ) : (
          <svg width="16" height="16" fill="#111" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      {/* Progress */}
      <div className="flex-1">
        <div className="h-[3px] bg-white/30 rounded-full">
          <div
            className="h-[3px] bg-white rounded-full"
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="text-[11px] text-white/80 mt-1 text-right">
          {format(duration)}
        </div>
      </div>
    </div>
  );
}
