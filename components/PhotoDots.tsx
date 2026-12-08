// Small "story bar" style indicator for which listing photo is showing.
export default function PhotoDots({ count, index }: { count: number; index: number }) {
  if (count < 2) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex gap-1">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`h-[3px] flex-1 rounded-full ${i === index ? "bg-white" : "bg-white/40"} shadow-sm`} />
      ))}
    </div>
  );
}
