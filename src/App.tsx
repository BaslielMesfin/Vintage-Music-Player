import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import * as jsmediatags from 'jsmediatags/dist/jsmediatags.min.js'
import {
  Album,
  AudioLines,
  ChevronDown,
  Disc3,
  Heart,
  Home,
  Import,
  Library,
  ListMusic,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat2,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserRound,
  Volume2,
  X,
} from 'lucide-react'
import { loadLibrary, loadSetting, removeTrack, savePlaylist, saveSetting, saveTrack } from './db'
import type { Playlist, Track, View, World } from './types'
import { cleanFilename, formatTime } from './utils'

const NAV_ITEMS: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'songs', label: 'Songs', icon: Music2 },
  { id: 'albums', label: 'Albums', icon: Album },
  { id: 'artists', label: 'Artists', icon: UserRound },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'recent', label: 'Recent', icon: AudioLines },
]

function pictureToDataUrl(picture?: { format: string; data: number[] }) {
  if (!picture) return undefined
  let binary = ''
  for (const byte of picture.data) binary += String.fromCharCode(byte)
  return `data:${picture.format};base64,${btoa(binary)}`
}

function readTags(file: File) {
  return new Promise<{ title?: string; artist?: string; album?: string; year?: string; artwork?: string }>((resolve) => {
    jsmediatags.read(file, {
      onSuccess: ({ tags }) => resolve({ ...tags, artwork: pictureToDataUrl(tags.picture) }),
      onError: () => resolve({}),
    })
  })
}

function artStyle(track?: Track) {
  const seed = track ? [...`${track.title}${track.artist}`].reduce((sum, char) => sum + char.charCodeAt(0), 0) : 31
  const hue = seed % 360
  return { '--art-hue': hue } as CSSProperties
}

function Artwork({ track, className = '' }: { track?: Track; className?: string }) {
  if (track?.artwork) return <img className={`artwork ${className}`} src={track.artwork} alt={`${track.album || track.title} cover`} />
  return (
    <div className={`artwork artwork--placeholder ${className}`} style={artStyle(track)} aria-label="Artwork unavailable">
      <Disc3 aria-hidden="true" />
      <span>{track?.title?.slice(0, 1) || 'M'}</span>
    </div>
  )
}

type EditDraft = Pick<Track, 'title' | 'artist' | 'album' | 'year' | 'artwork'>

export default function App() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [world, setWorld] = useState<World>('modern')
  const [view, setView] = useState<View>('home')
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [queue, setQueue] = useState<string[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.82)
  const [search, setSearch] = useState('')
  const [showWorlds, setShowWorlds] = useState(false)
  const [showQueue, setShowQueue] = useState(false)
  const [showIntro, setShowIntro] = useState(false)
  const [editing, setEditing] = useState<Track | null>(null)
  const [playlistDialog, setPlaylistDialog] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const objectUrl = useRef<string | null>(null)

  const currentTrack = tracks.find((track) => track.id === currentId)

  useEffect(() => {
    Promise.all([
      loadLibrary(),
      loadSetting<World>('world', 'modern'),
      loadSetting<string | null>('currentId', null),
      loadSetting<number>('progress', 0),
      loadSetting<boolean>('introSeen', false),
    ]).then(([library, savedWorld, savedCurrentId, savedProgress, introSeen]) => {
      const restoredTracks = library.tracks.sort((a, b) => b.addedAt - a.addedAt)
      setTracks(restoredTracks)
      setPlaylists(library.playlists)
      setWorld(savedWorld)
      setCurrentId(savedCurrentId && restoredTracks.some((track) => track.id === savedCurrentId) ? savedCurrentId : restoredTracks[0]?.id ?? null)
      setProgress(savedProgress)
      setShowIntro(!introSeen)
      setHydrated(true)
    })
  }, [])

  useEffect(() => {
    if (hydrated) saveSetting('world', world)
  }, [world, hydrated])

  useEffect(() => {
    if (hydrated) saveSetting('currentId', currentId)
  }, [currentId, hydrated])

  useEffect(() => {
    if (!currentTrack?.file || !audioRef.current) return
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = URL.createObjectURL(currentTrack.file)
    audioRef.current.src = objectUrl.current
    audioRef.current.currentTime = progress
    audioRef.current.volume = volume
    return () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = null
    }
    // Progress is restored once when the track changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, currentTrack?.file])

  useEffect(() => {
    if ('mediaSession' in navigator && currentTrack) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.artwork ? [{ src: currentTrack.artwork }] : [],
      })
      navigator.mediaSession.setActionHandler('play', () => void togglePlayback(true))
      navigator.mediaSession.setActionHandler('pause', () => void togglePlayback(false))
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (audioRef.current && details.seekTime != null) audioRef.current.currentTime = details.seekTime
      })
    }
  }, [currentTrack])

  async function togglePlayback(force?: boolean) {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    const shouldPlay = force ?? !isPlaying
    if (shouldPlay) {
      try {
        await audio.play()
        setIsPlaying(true)
      } catch {
        setIsPlaying(false)
      }
    } else {
      audio.pause()
      setIsPlaying(false)
    }
  }

  function playTrack(track: Track) {
    if (track.id === currentId) {
      void togglePlayback()
      return
    }
    setCurrentId(track.id)
    setProgress(0)
    setQueue([])
    setIsPlaying(false)
    window.setTimeout(() => void audioRef.current?.play().then(() => setIsPlaying(true)), 0)
  }

  async function loadDemo() {
    setIsImporting(true)
    try {
      const response = await fetch('/demo.mp3')
      if (!response.ok) throw new Error('Demo unavailable')
      const file = await response.blob()
      const demo: Track = {
        id: crypto.randomUUID(),
        title: 'Neon Static',
        artist: 'Music Player Demo',
        album: 'First Pressing',
        duration: 15,
        file,
        addedAt: Date.now(),
        playCount: 0,
        favorite: false,
      }
      await saveTrack(demo)
      setTracks((items) => [demo, ...items])
      setCurrentId(demo.id)
      setProgress(0)
    } finally {
      setIsImporting(false)
    }
  }

  async function importFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).filter((file) => file.type.startsWith('audio/'))
    if (!files.length) return
    setIsImporting(true)
    const imported: Track[] = []
    for (const file of files) {
      const tags = await readTags(file)
      const track: Track = {
        id: crypto.randomUUID(),
        title: tags.title || cleanFilename(file.name),
        artist: tags.artist || 'Unknown artist',
        album: tags.album || 'Unknown album',
        year: tags.year,
        artwork: tags.artwork,
        duration: 0,
        file,
        addedAt: Date.now(),
        playCount: 0,
        favorite: false,
      }
      await saveTrack(track)
      imported.push(track)
    }
    setTracks((existing) => [...imported, ...existing])
    if (!currentId && imported[0]) setCurrentId(imported[0].id)
    setIsImporting(false)
    event.target.value = ''
  }

  async function toggleFavorite(track: Track) {
    const updated = { ...track, favorite: !track.favorite }
    await saveTrack(updated)
    setTracks((items) => items.map((item) => (item.id === track.id ? updated : item)))
  }

  async function deleteTrack(track: Track) {
    if (!window.confirm(`Delete “${track.title}” from Music Player? Your original file will not be changed.`)) return
    await removeTrack(track.id)
    setTracks((items) => items.filter((item) => item.id !== track.id))
    if (currentId === track.id) {
      audioRef.current?.pause()
      setCurrentId(null)
      setIsPlaying(false)
    }
  }

  async function updateTrack(track: Track) {
    await saveTrack(track)
    setTracks((items) => items.map((item) => (item.id === track.id ? track : item)))
    setEditing(null)
  }

  async function createPlaylist(name: string, cover?: string, trackIds: string[] = []) {
    const playlist: Playlist = { id: crypto.randomUUID(), name, cover, trackIds, createdAt: Date.now() }
    await savePlaylist(playlist)
    setPlaylists((items) => [...items, playlist])
    setPlaylistDialog(false)
  }

  function seek(value: number) {
    if (!audioRef.current) return
    audioRef.current.currentTime = value
    setProgress(value)
  }

  function finishTrack() {
    const nextId = queue[0]
    if (nextId) {
      setQueue((items) => items.slice(1))
      const next = tracks.find((track) => track.id === nextId)
      if (next) playTrack(next)
      return
    }
    setIsPlaying(false)
    setProgress(0)
  }

  const filteredTracks = useMemo(() => {
    const query = search.trim().toLowerCase()
    let items = [...tracks]
    if (view === 'favorites') items = items.filter((track) => track.favorite)
    if (view === 'recent') items.sort((a, b) => (b.lastPlayedAt ?? b.addedAt) - (a.lastPlayedAt ?? a.addedAt))
    if (query) items = items.filter((track) => `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(query))
    return items
  }, [tracks, search, view])

  const albums = useMemo(() => {
    const map = new Map<string, Track>()
    for (const track of filteredTracks) if (!map.has(`${track.album}|${track.artist}`)) map.set(`${track.album}|${track.artist}`, track)
    return [...map.values()]
  }, [filteredTracks])

  const artists = useMemo(() => {
    const counts = new Map<string, number>()
    for (const track of filteredTracks) counts.set(track.artist, (counts.get(track.artist) ?? 0) + 1)
    return [...counts.entries()]
  }, [filteredTracks])

  const finishIntro = () => {
    saveSetting('introSeen', true)
    setShowIntro(false)
    fileInput.current?.click()
  }

  return (
    <div className={`app world-${world}`}>
      <audio
        ref={audioRef}
        loop={repeat}
        onTimeUpdate={(event) => {
          const value = event.currentTarget.currentTime
          setProgress(value)
          if (Math.floor(value) % 5 === 0) saveSetting('progress', value)
        }}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onEnded={finishTrack}
      />
      <input ref={fileInput} className="sr-only" type="file" accept="audio/*" multiple onChange={importFiles} />

      <Sidebar view={view} setView={setView} world={world} onImport={() => fileInput.current?.click()} />

      <main className="main-shell">
        <header className="topbar">
          <button className="mobile-brand" onClick={() => setView('home')} aria-label="Home">
            <Disc3 /> <span>MUSIC PLAYER</span>
          </button>
          <label className="search-box">
            <Search />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search songs, artists, albums" />
            <kbd>⌘ K</kbd>
          </label>
          <div className="topbar-actions">
            <button className="import-button" onClick={() => fileInput.current?.click()} disabled={isImporting}>
              <Import /> <span>{isImporting ? 'Importing…' : 'Import music'}</span>
            </button>
            <button className="world-button" onClick={() => setShowWorlds(true)}>
              {world === 'modern' ? <Sparkles /> : <Disc3 />}
              <span>{world === 'modern' ? 'Modern' : 'Vinyl'}</span>
              <ChevronDown />
            </button>
          </div>
        </header>

        {view === 'home' ? (
          <HomeView
            world={world}
            track={currentTrack}
            tracks={tracks}
            isPlaying={isPlaying}
            progress={progress}
            duration={duration || currentTrack?.duration || 0}
            volume={volume}
            queue={queue.map((id) => tracks.find((track) => track.id === id)).filter(Boolean) as Track[]}
            onToggle={() => void togglePlayback()}
            onSeek={seek}
            onVolume={(value) => {
              setVolume(value)
              if (audioRef.current) audioRef.current.volume = value
            }}
            onImport={() => fileInput.current?.click()}
            onDemo={loadDemo}
            onOpenQueue={() => setShowQueue(true)}
            onPlay={playTrack}
            onPrevious={() => seek(0)}
            onNext={finishTrack}
            repeat={repeat}
            onRepeat={() => setRepeat((value) => !value)}
            onShuffle={() => setQueue((items) => [...items].sort(() => Math.random() - 0.5))}
          />
        ) : (
          <LibraryView
            view={view}
            world={world}
            tracks={filteredTracks}
            albums={albums}
            artists={artists}
            playlists={playlists}
            currentId={currentId}
            isPlaying={isPlaying}
            onPlay={playTrack}
            onFavorite={toggleFavorite}
            onEdit={setEditing}
            onDelete={deleteTrack}
            onQueue={(track) => setQueue((items) => [...items, track.id])}
            onCreatePlaylist={() => setPlaylistDialog(true)}
            onImport={() => fileInput.current?.click()}
          />
        )}
      </main>

      <MobileNav view={view} setView={setView} onWorld={() => setShowWorlds(true)} />

      {currentTrack && view !== 'home' && (
        <MiniPlayer track={currentTrack} isPlaying={isPlaying} progress={progress} duration={duration} onToggle={() => void togglePlayback()} onSeek={seek} />
      )}

      {showWorlds && <WorldPicker world={world} onSelect={(next) => { setWorld(next); setShowWorlds(false) }} onClose={() => setShowWorlds(false)} />}
      {showQueue && <QueueSheet queue={queue} tracks={tracks} onClose={() => setShowQueue(false)} onRemove={(id) => setQueue((items) => items.filter((item) => item !== id))} />}
      {editing && <EditTrackDialog track={editing} onSave={updateTrack} onClose={() => setEditing(null)} />}
      {playlistDialog && <PlaylistDialog tracks={tracks} onCreate={createPlaylist} onClose={() => setPlaylistDialog(false)} />}
      {showIntro && <Intro onBegin={finishIntro} onClose={() => { saveSetting('introSeen', true); setShowIntro(false) }} />}
    </div>
  )
}

function Sidebar({ view, setView, world, onImport }: { view: View; setView: (view: View) => void; world: World; onImport: () => void }) {
  return (
    <aside className="sidebar">
      <button className="brand" onClick={() => setView('home')}>
        <span className="brand-mark"><Disc3 /></span>
        <span>MUSIC<br />PLAYER</span>
      </button>
      <nav>
        {NAV_ITEMS.map((item) => (
          <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)} title={item.label}>
            <item.icon /><span>{item.label}</span>
          </button>
        ))}
      </nav>
      <button className="sidebar-import" onClick={onImport}><Plus /> <span>Add music</span></button>
      <div className="sidebar-world">{world === 'modern' ? 'M—01' : 'V—02'}</div>
    </aside>
  )
}

type HomeProps = {
  world: World
  track?: Track
  tracks: Track[]
  isPlaying: boolean
  progress: number
  duration: number
  volume: number
  queue: Track[]
  onToggle: () => void
  onSeek: (value: number) => void
  onVolume: (value: number) => void
  onImport: () => void
  onDemo: () => void
  onOpenQueue: () => void
  onPlay: (track: Track) => void
  onPrevious: () => void
  onNext: () => void
  repeat: boolean
  onRepeat: () => void
  onShuffle: () => void
}

function HomeView(props: HomeProps) {
  if (!props.track) return <EmptyHome world={props.world} onImport={props.onImport} onDemo={props.onDemo} />
  const readyProps = { ...props, track: props.track }
  return props.world === 'modern' ? <ModernPlayer {...readyProps} /> : <VinylPlayer {...readyProps} />
}

function EmptyHome({ world, onImport, onDemo }: { world: World; onImport: () => void; onDemo: () => void }) {
  return (
    <section className="empty-home">
      <div className="empty-orbit"><Disc3 /></div>
      <p>{world === 'modern' ? 'YOUR PRIVATE LISTENING SPACE' : 'THE TURNTABLE IS WAITING'}</p>
      <h1>Bring your music<br />into focus.</h1>
      <div className="empty-actions"><button className="primary-button" onClick={onImport}><Import /> Import music</button><button className="secondary-button" onClick={onDemo}><Play /> Try the demo</button></div>
      <span>MP3, M4A, WAV, FLAC and other browser-supported audio</span>
    </section>
  )
}

function ModernPlayer({ track, tracks, isPlaying, progress, duration, volume, queue, onToggle, onSeek, onVolume, onOpenQueue, onPlay, onPrevious, onNext, repeat, onRepeat, onShuffle }: HomeProps & { track: Track }) {
  const percent = duration ? Math.min(100, (progress / duration) * 100) : 0
  return (
    <section className="modern-home">
      <div className="modern-stage">
        <div className="stage-label"><span>NOW PLAYING</span><span>{String(tracks.indexOf(track) + 1).padStart(2, '0')} / {String(tracks.length).padStart(2, '0')}</span></div>
        <div className="art-frame">
          <div className="art-echo" style={{ backgroundImage: track.artwork ? `url(${track.artwork})` : undefined }} />
          <Artwork track={track} />
          <div className="playing-stamp">{isPlaying ? 'PLAYING' : 'PAUSED'}</div>
        </div>
        <div className="track-heading">
          <div><p>{track.album}</p><h1>{track.title}</h1><h2>{track.artist}</h2></div>
          <button className={track.favorite ? 'icon-button favorite' : 'icon-button'} aria-label="Favorite"><Heart fill={track.favorite ? 'currentColor' : 'none'} /></button>
        </div>
        <div className="waveform" aria-hidden="true">
          {Array.from({ length: 64 }, (_, index) => <i key={index} className={index / 64 * 100 <= percent ? 'played' : ''} style={{ height: `${20 + ((index * 19) % 65)}%` }} />)}
        </div>
        <input className="seek" type="range" min="0" max={duration || 1} value={Math.min(progress, duration || 1)} onChange={(event) => onSeek(Number(event.target.value))} aria-label="Seek" />
        <div className="time-row"><span>{formatTime(progress)}</span><span>-{formatTime(Math.max(0, duration - progress))}</span></div>
        <PlayerControls isPlaying={isPlaying} onToggle={onToggle} onPrevious={onPrevious} onNext={onNext} repeat={repeat} onRepeat={onRepeat} onShuffle={onShuffle} />
        <div className="volume-row"><Volume2 /><input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => onVolume(Number(event.target.value))} /><span>{Math.round(volume * 100)}</span></div>
      </div>
      <QueuePanel queue={queue} tracks={tracks} current={track} onOpen={onOpenQueue} onPlay={onPlay} />
    </section>
  )
}

function VinylPlayer({ track, tracks, isPlaying, progress, duration, volume, queue, onToggle, onSeek, onVolume, onOpenQueue, onPlay, onPrevious, onNext, repeat, onRepeat, onShuffle }: HomeProps & { track: Track }) {
  const angle = duration ? -33 + (progress / duration) * 18 : -33
  return (
    <section className="vinyl-home">
      <div className="vinyl-stage">
        <div className="vinyl-kicker"><span>NOW SPINNING</span><span>33⅓ RPM</span></div>
        <div className="turntable">
          <div className={`record ${isPlaying ? 'spinning' : ''}`}>
            <div className="record-grooves" />
            <div className="record-label" style={artStyle(track)}><Artwork track={track} /></div>
            <div className="record-hole" />
          </div>
          <div className="tonearm" style={{ transform: `rotate(${angle}deg)` }}><i /><b /></div>
          <div className="speed-control"><i className={isPlaying ? 'lit' : ''} /><span>START<br />STOP</span></div>
          <div className="deck-model">MP—02</div>
        </div>
        <div className="vinyl-meta">
          <div className="sleeve"><Artwork track={track} /></div>
          <div><p>{track.album}</p><h1>{track.title}</h1><h2>{track.artist}</h2></div>
        </div>
        <div className="vinyl-timeline">
          <span>{formatTime(progress)}</span>
          <input type="range" min="0" max={duration || 1} value={Math.min(progress, duration || 1)} onChange={(event) => onSeek(Number(event.target.value))} aria-label="Seek" />
          <span>{formatTime(duration)}</span>
        </div>
        <PlayerControls isPlaying={isPlaying} onToggle={onToggle} onPrevious={onPrevious} onNext={onNext} repeat={repeat} onRepeat={onRepeat} onShuffle={onShuffle} />
        <div className="volume-row"><Volume2 /><input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => onVolume(Number(event.target.value))} /><span>{Math.round(volume * 100)}</span></div>
      </div>
      <QueuePanel queue={queue} tracks={tracks} current={track} onOpen={onOpenQueue} onPlay={onPlay} />
    </section>
  )
}

function PlayerControls({ isPlaying, onToggle, onPrevious, onNext, repeat, onRepeat, onShuffle }: { isPlaying: boolean; onToggle: () => void; onPrevious: () => void; onNext: () => void; repeat: boolean; onRepeat: () => void; onShuffle: () => void }) {
  return (
    <div className="player-controls">
      <button aria-label="Shuffle queue" onClick={onShuffle}><Shuffle /></button>
      <button aria-label="Restart song" onClick={onPrevious}><SkipBack fill="currentColor" /></button>
      <button className="play-button" onClick={onToggle} aria-label={isPlaying ? 'Pause' : 'Play'}>
        {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <button aria-label="Next in queue" onClick={onNext}><SkipForward fill="currentColor" /></button>
      <button className={repeat ? 'control-active' : ''} aria-label="Repeat song" onClick={onRepeat}><Repeat2 /></button>
    </div>
  )
}

function QueuePanel({ queue, tracks, current, onOpen, onPlay }: { queue: Track[]; tracks: Track[]; current: Track; onOpen: () => void; onPlay: (track: Track) => void }) {
  const suggestions = queue.length ? queue : tracks.filter((track) => track.id !== current.id).slice(0, 4)
  return (
    <aside className="queue-panel">
      <div className="section-heading"><div><span>UP NEXT</span><h3>Queue</h3></div><button onClick={onOpen}>View all</button></div>
      <div className="queue-current"><Artwork track={current} /><div><span>PLAYING NOW</span><strong>{current.title}</strong><small>{current.artist}</small></div><AudioLines /></div>
      <div className="queue-list">
        {suggestions.map((track, index) => (
          <button key={track.id} onClick={() => onPlay(track)}><span>{String(index + 1).padStart(2, '0')}</span><Artwork track={track} /><div><strong>{track.title}</strong><small>{track.artist}</small></div><span>{formatTime(track.duration)}</span></button>
        ))}
        {!suggestions.length && <p className="quiet">Nothing queued. Choose a song when you’re ready.</p>}
      </div>
      <div className="library-glance">
        <span>YOUR LIBRARY</span>
        <strong>{tracks.length}</strong>
        <small>{tracks.length === 1 ? 'track' : 'tracks'} collected</small>
      </div>
    </aside>
  )
}

type LibraryProps = {
  view: View; world: World; tracks: Track[]; albums: Track[]; artists: [string, number][]; playlists: Playlist[]; currentId: string | null; isPlaying: boolean
  onPlay: (track: Track) => void; onFavorite: (track: Track) => void; onEdit: (track: Track) => void; onDelete: (track: Track) => void; onCreatePlaylist: () => void; onImport: () => void
  onQueue: (track: Track) => void
}

function LibraryView(props: LibraryProps) {
  const title = NAV_ITEMS.find((item) => item.id === props.view)?.label ?? 'Library'
  const subtitle = props.view === 'recent' ? 'What has been in rotation' : props.view === 'favorites' ? 'The songs you keep close' : 'Your private collection'
  return (
    <section className="library-view">
      <div className="library-title"><div><span>COLLECTION / {props.world.toUpperCase()}</span><h1>{title}</h1><p>{subtitle}</p></div>{props.view === 'playlists' ? <button className="primary-button" onClick={props.onCreatePlaylist}><Plus /> New playlist</button> : <button className="secondary-button" onClick={props.onImport}><Import /> Add music</button>}</div>
      {props.view === 'albums' ? (
        <div className={props.world === 'vinyl' ? 'album-grid sleeve-grid' : 'album-grid'}>{props.albums.map((track) => <button className="album-card" key={`${track.album}-${track.artist}`} onClick={() => props.onPlay(track)}><div className="album-art-wrap"><Artwork track={track} /><span><Play fill="currentColor" /></span></div><strong>{track.album}</strong><small>{track.artist}</small></button>)}</div>
      ) : props.view === 'artists' ? (
        <div className="artist-grid">{props.artists.map(([artist, count]) => <div className="artist-card" key={artist}><div>{artist.slice(0, 2).toUpperCase()}</div><strong>{artist}</strong><small>{count} {count === 1 ? 'song' : 'songs'}</small></div>)}</div>
      ) : props.view === 'playlists' ? (
        <div className="playlist-grid"><AutoCollection title="Recently Played" icon={<AudioLines />} /><AutoCollection title="Most Played" icon={<Sparkles />} /><AutoCollection title="Recently Added" icon={<Plus />} />{props.playlists.map((playlist) => <div className="playlist-card" key={playlist.id}><PlaylistCover playlist={playlist} tracks={props.tracks} /><strong>{playlist.name}</strong><small>{playlist.trackIds.length} songs</small></div>)}</div>
      ) : (
        <TrackTable {...props} />
      )}
    </section>
  )
}

function TrackTable({ tracks, currentId, isPlaying, onPlay, onFavorite, onEdit, onDelete, onQueue }: LibraryProps) {
  if (!tracks.length) return <div className="empty-list"><Disc3 /><h2>No music here yet</h2><p>Import a few songs and they’ll appear here.</p></div>
  return (
    <div className="track-table">
      <div className="track-table-head"><span>#</span><span>Title</span><span>Album</span><span>Added</span><span /></div>
      {tracks.map((track, index) => (
        <div className={currentId === track.id ? 'track-row active' : 'track-row'} key={track.id}>
          <button className="track-index" onClick={() => onPlay(track)}>{currentId === track.id && isPlaying ? <AudioLines /> : <><span>{String(index + 1).padStart(2, '0')}</span><Play fill="currentColor" /></>}</button>
          <div className="track-identity"><Artwork track={track} /><div><strong>{track.title}</strong><small>{track.artist}</small></div></div>
          <span className="track-album">{track.album}</span>
          <span className="track-date">{new Date(track.addedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          <div className="track-actions"><button onClick={() => onQueue(track)} aria-label="Add to queue"><Plus /></button><button className={track.favorite ? 'favorite' : ''} onClick={() => onFavorite(track)} aria-label="Favorite"><Heart fill={track.favorite ? 'currentColor' : 'none'} /></button><button onClick={() => onEdit(track)} aria-label="Edit"><SlidersHorizontal /></button><button onClick={() => onDelete(track)} aria-label="Delete"><Trash2 /></button></div>
        </div>
      ))}
    </div>
  )
}

function AutoCollection({ title, icon }: { title: string; icon: ReactNode }) {
  return <div className="playlist-card auto"><div>{icon}</div><strong>{title}</strong><small>Automatic collection</small></div>
}

function PlaylistCover({ playlist, tracks }: { playlist: Playlist; tracks: Track[] }) {
  if (playlist.cover) return <img src={playlist.cover} alt={`${playlist.name} cover`} />
  const artwork = playlist.trackIds.map((id) => tracks.find((track) => track.id === id)).filter((track): track is Track => Boolean(track?.artwork)).slice(0, 4)
  if (!artwork.length) return <div className="playlist-placeholder"><ListMusic /></div>
  return <div className={`playlist-collage count-${artwork.length}`}>{artwork.map((track) => <Artwork key={track.id} track={track} />)}</div>
}

function MobileNav({ view, setView, onWorld }: { view: View; setView: (view: View) => void; onWorld: () => void }) {
  return <nav className="mobile-nav"><button className={view === 'home' ? 'active' : ''} onClick={() => setView('home')}><Home /><span>Home</span></button><button className={view === 'songs' ? 'active' : ''} onClick={() => setView('songs')}><Library /><span>Library</span></button><button className={view === 'playlists' ? 'active' : ''} onClick={() => setView('playlists')}><ListMusic /><span>Playlists</span></button><button onClick={onWorld}><Disc3 /><span>World</span></button></nav>
}

function MiniPlayer({ track, isPlaying, progress, duration, onToggle, onSeek }: { track: Track; isPlaying: boolean; progress: number; duration: number; onToggle: () => void; onSeek: (value: number) => void }) {
  return <div className="mini-player"><Artwork track={track} /><div><strong>{track.title}</strong><small>{track.artist}</small></div><input type="range" min="0" max={duration || 1} value={Math.min(progress, duration || 1)} onChange={(event) => onSeek(Number(event.target.value))} /><span>{formatTime(progress)}</span><button onClick={onToggle}>{isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button></div>
}

function WorldPicker({ world, onSelect, onClose }: { world: World; onSelect: (world: World) => void; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="world-picker" onMouseDown={(event) => event.stopPropagation()}><div className="modal-heading"><div><span>CHANGE THE VIEW</span><h2>Choose a world</h2></div><button onClick={onClose}><X /></button></div><button className={world === 'modern' ? 'world-option active modern-preview' : 'world-option modern-preview'} onClick={() => onSelect('modern')}><div><Sparkles /><span>01</span></div><strong>Modern</strong><small>Bold, editorial, immediate.</small></button><button className={world === 'vinyl' ? 'world-option active vinyl-preview' : 'world-option vinyl-preview'} onClick={() => onSelect('vinyl')}><div><Disc3 /><span>02</span></div><strong>Vinyl</strong><small>Tactile, warm, deliberate.</small></button><div className="coming-worlds"><span>COMING LATER</span><p>Pocket Player · Cassette</p></div></div></div>
}

function QueueSheet({ queue, tracks, onClose, onRemove }: { queue: string[]; tracks: Track[]; onClose: () => void; onRemove: (id: string) => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="queue-sheet" onMouseDown={(event) => event.stopPropagation()}><div className="modal-heading"><div><span>PLAYBACK</span><h2>Queue</h2></div><button onClick={onClose}><X /></button></div>{queue.length ? queue.map((id, index) => { const track = tracks.find((item) => item.id === id); return track ? <div className="sheet-track" key={id}><span>{index + 1}</span><Artwork track={track} /><div><strong>{track.title}</strong><small>{track.artist}</small></div><button onClick={() => onRemove(id)}><X /></button></div> : null }) : <div className="empty-sheet"><ListMusic /><p>Your queue is empty.</p><small>Playing a song won’t automatically add the surrounding collection.</small></div>}</div></div>
}

function EditTrackDialog({ track, onSave, onClose }: { track: Track; onSave: (track: Track) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<EditDraft>({ title: track.title, artist: track.artist, album: track.album, year: track.year, artwork: track.artwork })
  const [finding, setFinding] = useState(false)
  async function findArtwork() {
    setFinding(true)
    try {
      const query = encodeURIComponent(`${draft.artist} ${draft.album || draft.title}`)
      const response = await fetch(`https://itunes.apple.com/search?term=${query}&entity=album&limit=1`)
      const data = await response.json() as { results?: { artworkUrl100?: string }[] }
      const artwork = data.results?.[0]?.artworkUrl100?.replace('100x100bb', '600x600bb')
      if (artwork && window.confirm('Use the artwork match we found?')) setDraft((value) => ({ ...value, artwork }))
      else if (!artwork) window.alert('No confident artwork match was found.')
    } catch {
      window.alert('Artwork lookup is unavailable right now.')
    } finally {
      setFinding(false)
    }
  }
  return <div className="modal-backdrop"><form className="edit-dialog" onSubmit={(event) => { event.preventDefault(); onSave({ ...track, ...draft }) }}><div className="modal-heading"><div><span>LIBRARY DETAILS</span><h2>Edit song</h2></div><button type="button" onClick={onClose}><X /></button></div><div className="edit-layout"><div><Artwork track={{ ...track, artwork: draft.artwork }} /><button type="button" className="secondary-button full" onClick={findArtwork} disabled={finding}><Search /> {finding ? 'Looking…' : 'Find official artwork'}</button></div><div className="form-fields"><label>Title<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required /></label><label>Artist<input value={draft.artist} onChange={(event) => setDraft({ ...draft, artist: event.target.value })} /></label><label>Album<input value={draft.album} onChange={(event) => setDraft({ ...draft, album: event.target.value })} /></label><label>Year<input value={draft.year ?? ''} onChange={(event) => setDraft({ ...draft, year: event.target.value })} /></label></div></div><div className="dialog-actions"><button type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Save changes</button></div></form></div>
}

function PlaylistDialog({ tracks, onCreate, onClose }: { tracks: Track[]; onCreate: (name: string, cover?: string, trackIds?: string[]) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const [cover, setCover] = useState<string>()
  const [selected, setSelected] = useState<string[]>([])
  function chooseCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setCover(String(reader.result))
    reader.readAsDataURL(file)
  }
  return <div className="modal-backdrop"><form className="playlist-dialog" onSubmit={(event) => { event.preventDefault(); onCreate(name, cover, selected) }}><div className="modal-heading"><div><span>NEW COLLECTION</span><h2>Create playlist</h2></div><button type="button" onClick={onClose}><X /></button></div><label className="cover-picker">{cover ? <img src={cover} alt="Selected playlist cover" /> : <><Plus /><span>Choose a cover</span></>}<input type="file" accept="image/*" onChange={chooseCover} /></label><label className="field-label">Playlist name<input value={name} onChange={(event) => setName(event.target.value)} autoFocus required placeholder="Late night rotation" /></label>{tracks.length > 0 && <fieldset className="playlist-tracks"><legend>Add songs</legend>{tracks.map((track) => <label key={track.id}><input type="checkbox" checked={selected.includes(track.id)} onChange={() => setSelected((items) => items.includes(track.id) ? items.filter((id) => id !== track.id) : [...items, track.id])} /><Artwork track={track} /><span><strong>{track.title}</strong><small>{track.artist}</small></span></label>)}</fieldset>}<div className="dialog-actions"><button type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit">Create playlist</button></div></form></div>
}

function Intro({ onBegin, onClose }: { onBegin: () => void; onClose: () => void }) {
  return <div className="intro"><button className="intro-skip" onClick={onClose}>Explore first</button><div className="intro-mark"><Disc3 /></div><span>YOUR MUSIC. DIFFERENTLY.</span><h1>One library.<br /><em>Two worlds.</em></h1><p>A private, tactile home for the music you already own. Begin in Modern, then switch to Vinyl without missing a beat.</p><div className="intro-worlds"><div><Sparkles /><strong>Modern</strong></div><i /><div><Disc3 /><strong>Vinyl</strong></div></div><button className="primary-button" onClick={onBegin}><Import /> Import your music</button><small>Your files stay on this device.</small></div>
}
