import React from 'react';

interface BrandMarkProps {
  className?: string;
}

/**
 * Geometric Weave brand mark inspired by interwoven threads and interconnected nodes.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-5 h-5' }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5 7.5C8.5 7.5 10.5 16.5 14 16.5C16.2 16.5 17.5 14.2 19 11.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M5 16.5C8.5 16.5 10.5 7.5 14 7.5C16.2 7.5 17.5 9.8 19 12.5"
        stroke="#5E6AD2"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="5" cy="7.5" r="2" fill="currentColor" />
      <circle cx="5" cy="16.5" r="2" fill="#5E6AD2" />
      <circle cx="19" cy="12" r="2" fill="currentColor" />
    </svg>
  );
};
