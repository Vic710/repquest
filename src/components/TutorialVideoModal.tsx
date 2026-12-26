"use client";

import type { SkillTutorial } from "@/data/skill-tutorials";

export function TutorialVideoModal({
  tutorial,
  onClose,
}: {
  tutorial: SkillTutorial;
  onClose: () => void;
}) {
  const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(tutorial.videoId)}?rel=0`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 px-3 pb-4 sm:items-center sm:px-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-[390px] flex-col overflow-hidden rounded-[24px] border border-white/[0.1] bg-[#0A0B0E] shadow-2xl sm:max-w-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-video-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8F135]">
              Form tutorial
            </p>
            <h2 id="tutorial-video-title" className="mt-1 text-base font-semibold leading-snug text-[#F4F6F8]">
              {tutorial.title}
            </h2>
            <p className="mt-1 text-xs text-[#94A0B4]">{tutorial.creator}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] shrink-0 rounded-xl border border-white/[0.12] px-3 text-xs font-semibold text-[#c5d0e0]"
          >
            Close
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-white/[0.08] bg-black">
            <iframe
              title={tutorial.title}
              src={embedSrc}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>

          <div className="mt-4 rounded-xl border border-[#C8F135]/25 bg-[#C8F135]/[0.06] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C8F135]">
              Key form cue
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#E8ECF2]">{tutorial.cuesHint}</p>
          </div>

          <a
            href={tutorial.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#C8F135] px-4 text-sm font-semibold text-[#0A0B0E]"
          >
            Open on YouTube
          </a>
        </div>
      </div>
    </div>
  );
}