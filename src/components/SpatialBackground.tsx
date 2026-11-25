'use client';

export function SpatialBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#f3f5f9] transition-colors duration-300 dark:bg-[#0a0c10]">
      {/* Soft atmospheric depth */}
      <div className="absolute -left-40 -top-40 h-[560px] w-[560px] rounded-full bg-sky-200/50 blur-[140px] dark:bg-slate-300/[0.05]" />
      <div className="absolute right-[-140px] top-[15%] h-[500px] w-[500px] rounded-full bg-indigo-200/40 blur-[150px] dark:bg-indigo-300/[0.06]" />
      <div className="absolute bottom-[-180px] left-[32%] h-[520px] w-[520px] rounded-full bg-slate-200/60 blur-[160px] dark:bg-sky-300/[0.04]" />

      {/* Subtle hairline spatial grid */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(15,23,42,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 75% 70% at 50% 42%, black 25%, transparent 100%)',
        }}
      />

      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/10 to-[#edf0f6]/80 dark:via-[#0a0c10]/30 dark:to-[#0a0c10]/90" />
    </div>
  );
}
