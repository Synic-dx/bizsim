/**
 * Landing hero background: original night-city art (see lib/city-svg.ts), loaded as a cached
 * static image so it adds nothing to the page HTML and never blocks first paint.
 */
export function CityNight({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG; next/image adds nothing here */}
      <img src="/bg/city.svg" alt="" decoding="async" fetchPriority="low" className="absolute inset-0 h-full w-full object-cover object-bottom" />
    </div>
  );
}
