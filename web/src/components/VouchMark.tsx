/** The Vouch mark: a diamond ring (follows the text colour, so it works in both themes) around a red V. */
export function VouchMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="600 362 732 731" className={className} role="img" aria-label="Vouch">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M966 372 L1321 727 L966 1082 L610 727 Z M966 503 L741 727 L966 951 L1190 727 Z"
      />
      <path fill="#FF3333" d="M821 652 L935 652 L966 722 L996 652 L1111 652 L966 893 Z" />
    </svg>
  );
}
