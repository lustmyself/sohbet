export default function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-display text-on-accent shadow-sm"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: "linear-gradient(140deg, #e2b48f 0%, #c98763 55%, #9c6a5a 100%)",
      }}
      aria-hidden
    >
      {name[0]}
    </div>
  );
}
