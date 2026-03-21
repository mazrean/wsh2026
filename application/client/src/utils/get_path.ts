export function getImagePath(imageId: string): string {
  return `/images/${imageId}.avif`;
}

export function getImageSrcSet(imageId: string): string {
  return `/images/${imageId}-256w.avif 256w, /images/${imageId}-384w.avif 384w, /images/${imageId}.avif 640w`;
}

export function getMoviePath(movieId: string): string {
  return `/movies/${movieId}.mp4`;
}

export function getSoundPath(soundId: string): string {
  return `/sounds/${soundId}.mp3`;
}

export function getSoundPeaksPath(soundId: string): string {
  return `/sounds/peaks/${soundId}.json`;
}

export function getProfileImagePath(profileImageId: string): string {
  return `/images/profiles/${profileImageId}.avif`;
}
