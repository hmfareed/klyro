'use client';

import React from 'react';
import styles from './SharkAvatar.module.css';

export interface SharkAvatarProps {
  /** True while the assistant is working. Set to false the moment the answer arrives. */
  thinking?: boolean;
  /** Rendered size in px (the logo is square). Defaults to 40. */
  size?: number;
  /**
   * Optional custom URL of the logo.
   * If omitted or pointing to the standard shark logo, renders the layered
   * animated emblem (stable ring + swimming shark + water ripples).
   */
  src?: string;
  className?: string;
}

const DEFAULT_SHARK_URLS = new Set([
  '/brand/shark-logo.svg',
  '/shark-logo.svg',
  'shark-logo.svg',
  '/brand/kai-logo.png',
  '/kai-logo.png',
]);

export function SharkAvatar({
  thinking = false,
  size = 40,
  src,
  className,
}: SharkAvatarProps) {
  // If no src is given, or if it points to the standard shark asset, use the layered version
  const isLayered = !src || DEFAULT_SHARK_URLS.has(src);
  const showBubbles = thinking && size >= 40;

  const rootClasses = [
    styles.root,
    thinking ? styles.isThinking : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span
      className={rootClasses}
      style={{ width: size, height: size }}
      role="img"
      aria-label={thinking ? 'Mako is thinking' : 'Mako logo'}
    >
      {thinking && (
        <>
          <span className={styles.waterRipple} aria-hidden="true" />
          <span className={`${styles.waterRipple} ${styles.delay}`} aria-hidden="true" />
        </>
      )}

      {isLayered ? (
        <span className={styles.stage}>
          {/* Stable orbital ring frame */}
          <img
            className={`${styles.ring} ${thinking ? styles.ringThinking : ''}`}
            src="/brand/shark-ring.svg"
            alt=""
            aria-hidden="true"
            draggable={false}
          />

          {/* Swimming shark body */}
          <img
            className={`${styles.shark} ${thinking ? styles.swimming : ''}`}
            src="/brand/shark-body.svg"
            alt=""
            aria-hidden="true"
            draggable={false}
          />

          {/* Ambient micro-bubbles when swimming at larger sizes */}
          {showBubbles && (
            <>
              <span className={`${styles.bubble} ${styles.b1}`} aria-hidden="true" />
              <span className={`${styles.bubble} ${styles.b2}`} aria-hidden="true" />
              <span className={`${styles.bubble} ${styles.b3}`} aria-hidden="true" />
            </>
          )}
        </span>
      ) : (
        /* Fallback for external/custom image sources */
        <img
          className={`${styles.logo} ${thinking ? styles.swimmingSingle : ''}`}
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      )}
    </span>
  );
}

export default SharkAvatar;
