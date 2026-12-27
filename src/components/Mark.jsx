// The bedtime line through a cup, seen from above: dark on day, light on night.
export function Mark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <clipPath id="mk"><rect width="64" height="64" rx="15" /></clipPath>
      <g clipPath="url(#mk)">
        <path fill="#ffc921" d="M0 0h32v64H0z" /><path fill="#1b2a5c" d="M32 0h32v64H32z" />
        <path fill="#17140f" d="M32 14a18 18 0 0 0 0 36z" /><path fill="#ffd75a" d="M32 14a18 18 0 0 1 0 36z" />
        <path fill="none" stroke="#ffd75a" strokeWidth="5" d="M47 26h3a6 6 0 0 1 0 12h-3" />
      </g>
    </svg>
  );
}
export const Wordmark = () => <span className="wordmark"><Mark /> Cafify</span>;
