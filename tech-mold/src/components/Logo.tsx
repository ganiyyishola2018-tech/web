/** The Tech Mold wordmark: a mold with one cell set in it, between the two words. */
export function Logo() {
  return (
    <a href="#top" className="logo" aria-label="Tech Mold">
      Tech
      <svg viewBox="0 0 22 22" aria-hidden="true"><path fillRule="evenodd" fill="currentColor" d="M5 0h12a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5Zm6 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z" /><circle cx="11" cy="11" r="3.6" fill="var(--gfp)" /></svg>
      Mold
    </a>
  );
}
