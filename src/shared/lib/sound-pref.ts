/** Preferência de som dos trailers (compartilhada entre o Início e os detalhes). */
const SOUND_PREF_KEY = "cinedash:trailer-sound-v2"

export function readSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'off'
  } catch {
    return true
  }
}

export function writeSoundPref(on: boolean) {
  try {
    localStorage.setItem(SOUND_PREF_KEY, on ? 'on' : 'off')
  } catch {
    /* modo privado etc. */
  }
}

/**
 * O navegador só deixa tocar com som depois que a pessoa interagiu com a
 * página (clique/tecla). Navegar por clique dentro do app já conta.
 */
export function canPlayWithSound(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
  return ua ? ua.hasBeenActive : true
}
