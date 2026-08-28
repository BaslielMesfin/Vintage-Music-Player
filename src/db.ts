import { openDB } from 'idb'
import type { Playlist, Track } from './types'

const dbPromise = openDB('music-player', 1, {
  upgrade(db) {
    db.createObjectStore('tracks', { keyPath: 'id' })
    db.createObjectStore('playlists', { keyPath: 'id' })
    db.createObjectStore('settings')
  },
})

export async function loadLibrary() {
  const db = await dbPromise
  return {
    tracks: (await db.getAll('tracks')) as Track[],
    playlists: (await db.getAll('playlists')) as Playlist[],
  }
}

export async function saveTrack(track: Track) {
  return (await dbPromise).put('tracks', track)
}

export async function removeTrack(id: string) {
  return (await dbPromise).delete('tracks', id)
}

export async function savePlaylist(playlist: Playlist) {
  return (await dbPromise).put('playlists', playlist)
}

export async function loadSetting<T>(key: string, fallback: T): Promise<T> {
  return ((await (await dbPromise).get('settings', key)) as T | undefined) ?? fallback
}

export async function saveSetting<T>(key: string, value: T) {
  return (await dbPromise).put('settings', value, key)
}
