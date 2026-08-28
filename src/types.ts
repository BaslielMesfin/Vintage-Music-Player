export type World = 'modern' | 'vinyl'
export type View = 'home' | 'songs' | 'albums' | 'artists' | 'playlists' | 'favorites' | 'recent'

export type Track = {
  id: string
  title: string
  artist: string
  album: string
  year?: string
  duration: number
  artwork?: string
  file?: Blob
  addedAt: number
  lastPlayedAt?: number
  playCount: number
  favorite: boolean
}

export type Playlist = {
  id: string
  name: string
  cover?: string
  trackIds: string[]
  createdAt: number
}
