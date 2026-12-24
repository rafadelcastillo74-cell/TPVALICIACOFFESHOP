interface AliciaLogoProps {
  compact?: boolean;
  className?: string;
}

export function AliciaLogo({ compact = false, className = '' }: AliciaLogoProps) {
  return (
    <div className={`flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width={compact ? 26 : 34}
        height={compact ? 26 : 34}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Steam lines */}
        <path
          d="M15.5 11.5C14.8 9.8 16.2 8.4 15.5 6.8"
          stroke="#1C1917"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M20 10.5C19.3 8.8 20.7 7.2 20 5.5"
          stroke="#1C1917"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M24.5 11.5C23.8 9.8 25.2 8.4 24.5 6.8"
          stroke="#1C1917"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Cup body */}
        <path
          d="M10 16H28V23C28 27.9706 23.9706 32 19 32C14.0294 32 10 27.9706 10 23V16Z"
          stroke="#1C1917"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Cup handle */}
        <path
          d="M28 18.5H30.5C32.433 18.5 34 20.067 34 22C34 23.933 32.433 25.5 30.5 25.5H27.7"
          stroke="#1C1917"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Saucer */}
        <path d="M8 35H30" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" />
        {/* Signature Alicia crimson heart */}
        <path
          d="M19 26.8L18.1 26C15.5 23.7 14 22.3 14 20.6C14 19.3 15 18.4 16.3 18.4C17.2 18.4 18.2 18.9 19 19.8C19.8 18.9 20.8 18.4 21.7 18.4C23 18.4 24 19.3 24 20.6C24 22.3 22.5 23.7 19.9 26L19 26.8Z"
          fill="#9F2B2B"
        />
      </svg>
      <span className={`font-display font-semibold tracking-tight text-[#1C1917] whitespace-nowrap ${compact ? 'text-lg' : 'text-2xl'}`}>
        Alicia
      </span>
    </div>
  );
}
