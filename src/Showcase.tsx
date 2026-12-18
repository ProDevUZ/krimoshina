import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Square, Play } from 'lucide-react'
import { ShoppingBag } from './storeIcons'
import { useStore } from './state'
import { Link, productUrl } from './nav'
import { previewTrack } from './audio'

import { activeBanners } from './display'

export function Spark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 42 42" aria-hidden="true" fill="currentColor">
      <path d="M26 0C23 16 26 18 42 20 25 22 22 25 16 42 18 26 15 24 0 22 16 19 19 17 26 0Z" />
    </svg>
  )
}

// Outlined lettering keeps the cover art independent of installed display fonts.
function PinkRush() {
  return (
    <svg className="rush-type" viewBox="0 0 406 213" aria-hidden="true" fill="currentColor">
      <g transform="translate(40,6) skewX(-13)" fillRule="evenodd">
        <path d="M0 0H58C84 0 96 14 96 34 96 56 81 69 57 69H35V94H0ZM35 24V45H48C57 45 61 42 61 34S56 24 48 24Z" />
        <path d="M99 0H134V94H99Z" />
        <path d="M139 0H175L210 45V0H243V94H208L172 49V94H139Z" />
        <path d="M248 0H283V36L315 0H357L315 44 358 94H313L283 56V94H248Z" />
        <g transform="translate(0,97) scale(.898,1)">
          <path d="M0 0H59Q101 0 101 29Q101 48 82 54Q98 56 100 75L102 94H66L64 79Q63 66 50 66H36V94H0ZM36 24V43H52Q65 43 65 33Q65 24 52 24Z" />
          <path d="M105 0H141V50Q141 68 156 68Q172 68 172 50V0H207V52Q207 96 156 96Q105 96 105 52Z" />
          <path d="M209 63H244Q246 74 261 74Q273 74 273 67Q273 62 260 60L242 57Q211 52 211 29Q211 -2 258 -2Q303 -2 306 30H272Q270 20 257 20Q245 20 245 26Q245 31 258 33L275 36Q308 41 308 64Q308 96 258 96Q212 96 209 63Z" />
          <path d="M312 0H347V33H381V0H416V94H381V60H347V94H312Z" />
        </g>
      </g>
      <path
        fill="#f6197a"
        d="M19 211Q180 167 382 181Q396 183 389 186Q201 184 98 204Q157 198 235 197Q124 204 20 213Z"
      />
      <g fill="#f6197a">
        <path d="M371 65C367 93 372 99 404 103 371 107 365 113 355 146 359 115 353 109 322 106 354 101 362 95 371 65Z" />
        <path d="M395 52C394 64 395 66 406 67 395 70 393 72 388 83 390 72 388 70 377 69 389 67 391 65 395 52Z" />
      </g>
    </svg>
  )
}

function Player({ id, title, cover }: { id: string; title: string; cover: string }) {
  const player = useRef<ReturnType<typeof previewTrack> | null>(null)
  const [playing, setPlaying] = useState(false)
  const { toast } = useStore()
  useEffect(() => () => player.current?.stop(), [])
  function toggle() {
    if (playing) {
      player.current?.stop()
      setPlaying(false)
    } else {
      try {
        player.current = previewTrack(id, () => setPlaying(false))
        setPlaying(true)
      } catch {
        toast('이 브라우저에서는 미리듣기를 지원하지 않아요.')
      }
    }
  }
  return (
    <button
      className={'sample' + (playing ? ' is-playing' : '')}
      onClick={toggle}
      aria-pressed={playing}
      aria-label={title + (playing ? ' 미리듣기 정지' : ' 미리듣기 재생')}
    >
      <span className="mini-disc">
        <img src={cover} alt="" />
      </span>
      <span className="song">
        <strong>{title}</strong>
        <span>Inst. Demo</span>
      </span>
      <span className="wave" aria-hidden="true">
        {[5, 10, 17, 9, 14, 24, 13, 8, 17, 22, 10, 5, 11, 17, 10, 6, 14, 8, 4].map((h, i) => (
          <i key={i} style={{ height: h, animationDelay: -i * 0.17 + 's' }} />
        ))}
      </span>
      <span className="play">
        {playing ? <Square size={13} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </span>
    </button>
  )
}

export function Showcase() {
  const list = activeBanners(useStore())
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true)
  const [hovered, setHovered] = useState(false)
  const touch = useRef([0, 0])
  const pos = slide % (list.length || 1)
  const current = list[pos]
  const rotate = list.length > 1 && list.some(item => item.theme)
  const playing = rotate && !paused && !hovered
  const next = list[(pos + 1) % (list.length || 1)]
  // Load only the upcoming photo, and only at the resolution in use.
  useEffect(() => {
    if (!playing || !next?.theme) return
    const img = new Image()
    img.fetchPriority = 'low'
    img.src = next.mobile && window.matchMedia('(max-width: 700px)').matches ? next.mobile : next.image
  }, [playing, next?.image, next?.mobile, next?.theme])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setSlide(index => (index + 1) % list.length)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [playing, list.length])
  if (!current) return null
  function select(index: number) {
    setPaused(true)
    setSlide(index)
  }
  function change(offset: number) {
    select((pos + offset + list.length) % list.length)
  }
  return (
    <section
      className={'showcase ' + current.art + (current.useCover ? ' release-hero' : '')}
      data-release={current.id}
      data-theme={current.theme}
      aria-label="추천 상품"
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => setHovered(false)}
      onFocus={e => { if (e.target.matches(':focus-visible')) setPaused(true) }}
      onTouchStart={(e) => {
        const { clientX, clientY } = e.touches[0]
        touch.current = [clientX, clientY]
      }}
      onTouchEnd={(e) => {
        const { clientX, clientY } = e.changedTouches[0]
        const dx = clientX - touch.current[0],
          dy = clientY - touch.current[1]
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) change(dx < 0 ? 1 : -1)
      }}
    >
      {current.useCover ? (
        <div className="release-covers" key={current.id}>
          {current.pairedCover && <img src={current.pairedCover} alt="" className="second-cover" />}
          <img src={current.cover} fetchPriority="high" alt={current.artist + ' — ' + current.name} />
          <Spark />
        </div>
      ) : <picture key={current.id}>
        {current.mobile && <source media="(max-width:700px)" srcSet={current.mobile} />}
        <img
          className="cover-photo"
          fetchPriority="high"
          src={current.image}
          alt={current.artist + ' — ' + current.name}
        />
      </picture>}
      <div className="stage wrap">
        <div key={'art-' + current.id} className="artwork" aria-live={playing ? 'off' : 'polite'}>
          <div className="artist-line">
            <b>{current.artist}</b>
            {current.tag && <><i />{current.tag}</>}
          </div>
          <h1 aria-label={current.name} className={current.compact ? 'long-title' : undefined}>
            {current.art === 'rush' ? <PinkRush /> : current.name}
            {current.theme === 'deadline' && <svg className="tour-stroke" viewBox="0 0 470 40" aria-hidden="true" fill="currentColor">
              <path d="M1 36Q153 3 430 9L465 15Q196 12 47 36L98 24Z" />
              <path d="M420 0Q414 16 443 18Q414 17 407 40Q413 18 386 17Q413 17 420 0Z" />
            </svg>}
          </h1>
          <Link to={productUrl(current.id)} className="release-btn">
            <ShoppingBag size={18} strokeWidth={2} /> {current.album ? '앨범 보러가기' : '상품 보러가기'}
          </Link>
        </div>
        {list.length > 1 && (
          <div className="pager" data-rotation={rotate || undefined}>
            <button aria-label="이전 배너" onClick={() => change(-1)}>
              <ChevronLeft size={18} />
            </button>
            <span>{String(pos + 1).padStart(2, '0')}</span>
            <div className="segments">
              {list.map((r, i) => (
                <button
                  key={r.id}
                  aria-label={r.name + ' 배너'}
                  aria-current={i === pos}
                  onClick={() => select(i)}
                />
              ))}
            </div>
            <span>{String(list.length).padStart(2, '0')}</span>
            <button aria-label="다음 배너" onClick={() => change(1)}>
              <ChevronRight size={18} />
            </button>
            {rotate && <button className="rotation" aria-label={paused ? '배너 자동 재생' : '배너 일시 정지'}
              onClick={() => { setPaused(!paused); setHovered(false) }}>
              {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
            </button>}
          </div>
        )}
        {current.art !== 'custom' && !current.theme && <Player key={current.id} id={current.id} title={current.name} cover={current.cover} />}
      </div>
    </section>
  )
}
