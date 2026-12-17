/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface TteQrBarcodeProps {
  seed: string;
  size?: number;
  muted?: boolean;
}

export function getTteCode(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `TTE-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

function isFinderCell(r: number, c: number, gridSize: number): boolean | null {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= gridSize - 7;
  const inBottomLeft = r >= gridSize - 7 && c < 7;

  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const localR = r >= gridSize - 7 ? r - (gridSize - 7) : r;
  const localC = c >= gridSize - 7 ? c - (gridSize - 7) : c;

  if (localR === 0 || localR === 6 || localC === 0 || localC === 6) return true;
  if (localR >= 2 && localR <= 4 && localC >= 2 && localC <= 4) return true;
  return false;
}

function isSeparatorCell(r: number, c: number, gridSize: number): boolean {
  if (r === 7 && (c <= 7 || c >= gridSize - 8)) return true;
  if (c === 7 && (r <= 7 || r >= gridSize - 8)) return true;
  if (r === gridSize - 8 && c <= 7) return true;
  if (c === gridSize - 8 && r <= 7) return true;
  return false;
}

export const TteQrBarcode: React.FC<TteQrBarcodeProps> = ({
  seed,
  size = 64,
  muted = false,
}) => {
  const gridSize = 21;
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 0x01000193);
  }

  const cells: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const finder = isFinderCell(r, c, gridSize);
      if (finder !== null) {
        if (finder) cells.push({ r, c });
        continue;
      }

      if (isSeparatorCell(r, c, gridSize)) {
        continue;
      }

      // Leave a 3x3 center zone for a clean subtle emblem/badge
      if (r >= 9 && r <= 11 && c >= 9 && c <= 11) {
        continue;
      }

      if (r === 6 || c === 6) {
        if ((r + c) % 2 === 0) cells.push({ r, c });
        continue;
      }

      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      if ((state >>> 0) % 2 === 0) {
        cells.push({ r, c });
      }
    }
  }

  const fillColor = muted ? '#94A3B8' : '#0F172A';

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${gridSize} ${gridSize}`}
      className="shrink-0 bg-white/95 rounded-lg border border-blue-200/80 shadow-xs p-1"
      role="img"
      aria-label={`Barcode TTE ${getTteCode(seed)}`}
    >
      {cells.map((cell) => (
        <rect
          key={`${cell.r}-${cell.c}`}
          x={cell.c}
          y={cell.r}
          width={1}
          height={1}
          fill={fillColor}
        />
      ))}
      <rect
        x={9}
        y={9}
        width={3}
        height={3}
        rx={0.5}
        fill={muted ? '#CBD5E1' : '#2563EB'}
      />
    </svg>
  );
};
