import React from 'react';
import type { Gender } from '../types';

interface DefaultAvatarProps {
  gender: Gender;
  profileCode?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Dignified, Shariah-respectful Islamic geometric default avatar.
 * Never uses stock/demo photography to impersonate real candidates.
 */
export const DefaultAvatar: React.FC<DefaultAvatarProps> = ({
  gender,
  profileCode,
  size = 'md',
  className = '',
}) => {
  const isMale = gender === 'male';
  const dim =
    size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-32 h-32' : 'w-full h-full';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden select-none ${
        isMale
          ? 'bg-gradient-to-br from-[#102B59] via-[#123B78] to-[#174DAA]'
          : 'bg-gradient-to-br from-[#123B78] via-[#174DAA] to-[#1E56B5]'
      } ${dim} ${className}`}
      role="img"
      aria-label={isMale ? 'পাত্রের সংরক্ষিত অ্যাভাটার' : 'পাত্রীর পর্দাশীল সংরক্ষিত অ্যাভাটার'}
    >
      {/* Subtle 8-point Islamic geometric star lattice */}
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 w-full h-full opacity-15"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`geo-${gender}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M20 0 L25 15 L40 20 L25 25 L20 40 L15 25 L0 20 L15 15 Z"
              fill="none"
              stroke="#FFC928"
              strokeWidth="0.9"
            />
          </pattern>
        </defs>
        <rect width="200" height="200" fill={`url(#geo-${gender})`} />
      </svg>

      {/* Dignified silhouette emblem */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        <div className="rounded-full bg-white/10 border border-[#FFC928]/40 p-3.5 backdrop-blur-[2px]">
          {isMale ? (
            <svg
              viewBox="0 0 64 64"
              className={size === 'sm' ? 'w-5 h-5' : 'w-14 h-14'}
              fill="none"
              aria-hidden="true"
            >
              {/* Stylized Sunnah Kufi cap & dignified bust */}
              <path
                d="M20 22 C20 14, 44 14, 44 22 L44 25 L20 25 Z"
                fill="#FFC928"
              />
              <circle cx="32" cy="30" r="10" fill="#FFFFFF" fillOpacity="0.92" />
              <path
                d="M14 56 C14 45, 22 41, 32 41 C42 41, 50 45, 50 56"
                fill="#FFFFFF"
                fillOpacity="0.92"
              />
              <path
                d="M28 41 L32 48 L36 41"
                stroke="#123B78"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 64 64"
              className={size === 'sm' ? 'w-5 h-5' : 'w-14 h-14'}
              fill="none"
              aria-hidden="true"
            >
              {/* Stylized modest Hijab silhouette */}
              <path
                d="M18 32 C18 18, 46 18, 46 32 L49 54 C44 56, 38 57, 32 57 C26 57, 20 56, 15 54 Z"
                fill="#FFFFFF"
                fillOpacity="0.92"
              />
              <ellipse cx="32" cy="30" rx="8.5" ry="10" fill="#123B78" fillOpacity="0.22" />
              <path
                d="M23 36 C26 42, 38 42, 41 36"
                stroke="#FFC928"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="32" cy="15" r="2.2" fill="#FFC928" />
            </svg>
          )}
        </div>
        {size !== 'sm' && profileCode && (
          <span className="mt-2.5 text-xs font-mono tracking-wider text-[#FFD43B] font-medium">
            {profileCode}
          </span>
        )}
      </div>
    </div>
  );
};
