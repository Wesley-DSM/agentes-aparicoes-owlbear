/**
 * Shared portrait crop geometry.
 * The same values are used by the crop editor preview, library cards and
 * the portrait shown inside the character sheet so the saved framing is
 * consistent everywhere.
 */
function clamp(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

export function getCoverCropTransform(character = {}) {
  const position = character.coverPosition && typeof character.coverPosition === 'object'
    ? character.coverPosition
    : {};
  const x = clamp(position.x, 0, 100, 50);
  const y = clamp(position.y, 0, 100, 50);
  const zoom = clamp(character.coverZoom, 1, 3, 1);
  const rotation = clamp(character.coverRotation, -180, 180, 0);
  const radians = rotation * Math.PI / 180;
  const rotationScale = Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians));

  return {
    x,
    y,
    zoom,
    rotation,
    rotationScale,
    offsetX: (50 - x) * (zoom - 1),
    offsetY: (50 - y) * (zoom - 1)
  };
}

export function coverCropStyle(character = {}) {
  const crop = getCoverCropTransform(character);
  return [
    'object-position:50% 50%',
    `--cover-zoom:${crop.zoom}`,
    `--cover-rotation-scale:${crop.rotationScale}`,
    `--cover-offset-x:${crop.offsetX}%`,
    `--cover-offset-y:${crop.offsetY}%`,
    `--cover-rotation:${crop.rotation}deg`
  ].join(';');
}
