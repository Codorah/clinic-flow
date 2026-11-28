import React from 'react';

/** Photo responsive : WebP 640 et 1200 px (le navigateur choisit), dimensions réservées pour éviter les sauts de mise en page. */
export function Photo({ name, alt, width, height, sizes = '(min-width: 1024px) 560px, 100vw', priority = false, className = '' }: {
  name: string; alt: string; width: number; height: number; sizes?: string; priority?: boolean; className?: string;
}) {
  return (
    <img
      src={`/images/${name}-1200.webp`}
      srcSet={`/images/${name}-640.webp 640w, /images/${name}-1200.webp 1200w`}
      sizes={sizes}
      width={width}
      height={height}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      {...(priority ? { fetchPriority: 'high' as const } : {})}
      className={className}
    />
  );
}
