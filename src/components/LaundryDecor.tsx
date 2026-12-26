import { useState } from 'react';
import { OrderStatus } from '../types/laundry';

export const LAUNDRY_IMAGES = {
  studio: '/src/assets/images/hero_laundry_bright_1797582803272.jpg',
  folded: '/src/assets/images/laundry_fresh_folded_1797582803002.jpg',
  care: '/src/assets/images/laundry_express_care_1797582803744.jpg',
  basket: '/src/assets/images/laundry_pickup_basket_1797582802340.jpg',
} as const;

export function LaundryBrandMark({
  className = 'w-10 h-10',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="8"
        y="10"
        width="48"
        height="46"
        rx="12"
        className="fill-sky-100 dark:fill-sky-950/90 stroke-[#0F2547] dark:stroke-sky-400"
        strokeWidth="2.5"
      />
      <path
        d="M8 21H56"
        className="stroke-[#0F2547] dark:stroke-sky-400"
        strokeWidth="2.5"
      />
      <circle
        cx="17"
        cy="15.5"
        r="2"
        className="fill-sky-600 dark:fill-sky-300"
      />
      <circle
        cx="24"
        cy="15.5"
        r="2"
        className="fill-amber-500 dark:fill-amber-400"
      />
      <rect
        x="38"
        y="13.5"
        width="10"
        height="4"
        rx="2"
        className="fill-[#0F2547]/20 dark:fill-sky-300/30"
      />
      <circle
        cx="32"
        cy="38.5"
        r="12.5"
        className="fill-white dark:fill-slate-900 stroke-[#0F2547] dark:stroke-sky-300"
        strokeWidth="2.5"
      />
      <path
        d="M21.5 39.5C24.5 36.5 28.5 36.5 32 39.5C35.5 42.5 39.5 42.5 42.5 39.5V41C42.5 46.5 37.8 50 32 50C26.2 50 21.5 46.5 21.5 41V39.5Z"
        className="fill-sky-400/75 dark:fill-sky-500/70"
      />
      <circle
        cx="28"
        cy="33"
        r="2"
        className="fill-sky-500 dark:fill-sky-300"
      />
      <circle
        cx="36.5"
        cy="34.5"
        r="1.4"
        className="fill-sky-400 dark:fill-sky-200"
      />
      <path
        d="M52 4C52.6 6.2 53.8 7.4 56 8C53.8 8.6 52.6 9.8 52 12C51.4 9.8 50.2 8.6 48 8C50.2 7.4 51.4 6.2 52 4Z"
        className="fill-sky-500 dark:fill-sky-300"
      />
    </svg>
  );
}

export function LaundryBubblesAccent({
  className = '',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <circle
        cx="132"
        cy="34"
        r="24"
        className="stroke-sky-400/35 dark:stroke-sky-400/20 fill-sky-200/20 dark:fill-sky-400/5"
        strokeWidth="1.5"
      />
      <circle
        cx="92"
        cy="66"
        r="14"
        className="stroke-sky-500/30 dark:stroke-sky-300/20 fill-sky-100/25 dark:fill-sky-500/5"
        strokeWidth="1.5"
      />
      <circle
        cx="152"
        cy="82"
        r="10"
        className="stroke-amber-400/35 dark:stroke-amber-300/20"
        strokeWidth="1.5"
      />
      <circle
        cx="60"
        cy="32"
        r="6"
        className="fill-sky-300/35 dark:fill-sky-400/20"
      />
      <path
        d="M114 14L115.6 18.4L120 20L115.6 21.6L114 26L112.4 21.6L108 20L112.4 18.4L114 14Z"
        className="fill-sky-400/45 dark:fill-sky-300/30"
      />
      <path
        d="M158 46L159 49L162 50L159 51L158 54L157 51L154 50L157 49L158 46Z"
        className="fill-amber-400/50 dark:fill-amber-300/30"
      />
    </svg>
  );
}

export function ClotheslineMotif({
  className = 'w-full h-9',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 640 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <path
        d="M8 10C160 22 480 22 632 10"
        className="stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      {/* Mini shirt */}
      <path
        d="M148 15L156 15L160 19L157 22L156 21V31H144V21L143 22L140 19L144 15H148Z"
        className="fill-sky-100 dark:fill-sky-900/70 stroke-sky-500/70 dark:stroke-sky-400/60"
        strokeWidth="1.2"
      />
      {/* Mini towel */}
      <rect
        x="312"
        y="17"
        width="16"
        height="16"
        rx="2"
        className="fill-amber-100/80 dark:fill-amber-900/50 stroke-amber-500/60 dark:stroke-amber-400/50"
        strokeWidth="1.2"
      />
      {/* Mini sock */}
      <path
        d="M478 15H484V26C484 28.5 487 29.5 489 29.5C490.5 29.5 491 31.5 489 32.5C486.5 33.8 478 32.5 478 27V15Z"
        className="fill-emerald-100/80 dark:fill-emerald-900/50 stroke-emerald-500/60 dark:stroke-emerald-400/50"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function LaundryStepIllustration({
  status,
  className = 'w-11 h-11',
}: {
  status: OrderStatus;
  className?: string;
}) {
  switch (status) {
    case 'received':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect width="48" height="48" rx="14" className="fill-sky-50 dark:fill-sky-950/70" />
          <path
            d="M12 21H36L33.5 35C33.2 36.7 31.8 38 30 38H18C16.2 38 14.8 36.7 14.5 35L12 21Z"
            className="fill-sky-200/70 dark:fill-sky-800/60 stroke-sky-700 dark:stroke-sky-300"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M17 21L21 13M31 21L27 13"
            className="stroke-sky-700 dark:stroke-sky-300"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M20 29L23 32L29 26"
            className="stroke-[#0F2547] dark:stroke-white"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'washing':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect width="48" height="48" rx="14" className="fill-blue-50 dark:fill-blue-950/70" />
          <circle
            cx="24"
            cy="25"
            r="11"
            className="fill-white dark:fill-slate-900 stroke-blue-600 dark:stroke-blue-300"
            strokeWidth="2"
          />
          <path
            d="M15 26C18 23.5 21 23.5 24 26C27 28.5 30 28.5 33 26C33 31 29 35 24 35C19 35 15 31 15 26Z"
            className="fill-blue-400/75 dark:fill-blue-500/70"
          />
          <circle cx="20" cy="19" r="2" className="fill-sky-400" />
          <circle cx="31" cy="14" r="1.5" className="fill-sky-300" />
        </svg>
      );
    case 'drying':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect width="48" height="48" rx="14" className="fill-amber-50 dark:fill-amber-950/60" />
          <circle
            cx="29"
            cy="18"
            r="5.5"
            className="fill-amber-300/80 dark:fill-amber-400/70 stroke-amber-600 dark:stroke-amber-300"
            strokeWidth="1.8"
          />
          <path
            d="M12 27H29C31 27 32.5 25.5 32.5 23.8C32.5 22 31 20.8 29.5 20.8M14 33H25C26.5 33 27.8 34 27.8 35.5"
            className="stroke-amber-700 dark:stroke-amber-300"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'ironing':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect width="48" height="48" rx="14" className="fill-indigo-50 dark:fill-indigo-950/70" />
          <path
            d="M13 33H36L32 23H19C15.5 23 13 26.5 13 31V33Z"
            className="fill-indigo-200/70 dark:fill-indigo-800/60 stroke-indigo-700 dark:stroke-indigo-300"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M21 23V18H31"
            className="stroke-indigo-700 dark:stroke-indigo-300"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M16 16L18 14M22 14L23 12"
            className="stroke-indigo-400 dark:stroke-indigo-300"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'ready':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect width="48" height="48" rx="14" className="fill-emerald-50 dark:fill-emerald-950/60" />
          <rect
            x="13"
            y="18"
            width="22"
            height="17"
            rx="4"
            className="fill-emerald-200/70 dark:fill-emerald-800/50 stroke-emerald-700 dark:stroke-emerald-300"
            strokeWidth="2"
          />
          <path
            d="M19 18C19 14.5 21 12.5 24 12.5C27 12.5 29 14.5 29 18"
            className="stroke-emerald-700 dark:stroke-emerald-300"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M13 24H35"
            className="stroke-emerald-600/70 dark:stroke-emerald-300/70"
            strokeWidth="1.8"
          />
        </svg>
      );
    case 'completed':
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect width="48" height="48" rx="14" className="fill-slate-100 dark:fill-slate-800" />
          <circle
            cx="24"
            cy="24"
            r="11"
            className="fill-emerald-500/15 stroke-emerald-600 dark:stroke-emerald-400"
            strokeWidth="2"
          />
          <path
            d="M18.5 24.5L22.2 28.2L29.8 20.5"
            className="stroke-emerald-700 dark:stroke-emerald-300"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function LaundryImageFrame({
  src,
  alt,
  caption,
  subcaption,
  className = '',
  imgClassName = '',
}: {
  src: string;
  alt: string;
  caption?: string;
  subcaption?: string;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-sky-100 via-slate-100 to-sky-50 dark:from-slate-800 dark:via-slate-900 dark:to-sky-950 ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      ) : (
        <div className="w-full h-full min-h-[180px] flex flex-col items-center justify-center p-6 text-center gap-3">
          <LaundryBrandMark className="w-12 h-12" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {alt}
          </p>
        </div>
      )}

      {(caption || subcaption) && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-4 sm:p-5">
          {caption && (
            <p className="text-sm font-semibold text-white leading-snug">
              {caption}
            </p>
          )}
          {subcaption && (
            <p className="text-xs text-sky-100/90 mt-0.5 leading-relaxed">
              {subcaption}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
