import { useEffect, useRef, useState } from 'react'
import { toVideoEmbed, youtubeId } from '../data'
import { Icon } from './Icon'

/**
 * Plays growing fragments of a track. YouTube is embedded behind a cover so the
 * video does not give the answer away; audio/video files use a media element.
 */
export function FragmentPlayer({
  url,
  startAt,
  fragments,
  step,
  revealed,
  onPlay,
  compact = false,
  visual = false,
  muted = false,
  revealUrl = '',
}: {
  url: string
  startAt: number
  fragments: number[]
  /** Highest fragment already played, -1 if none. */
  step: number
  revealed: boolean
  onPlay?: (index: number) => void
  compact?: boolean
  /** Video mode: the picture is shown while a fragment plays (and hidden between fragments). */
  visual?: boolean
  muted?: boolean
  /** Audio mode: a video to play once the answer is revealed. */
  revealUrl?: string
}) {
  const [playing, setPlaying] = useState<{ index: number; nonce: number } | null>(null)
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const ytId = youtubeId(url)
  const isFile = !ytId && toVideoEmbed(url).kind === 'file'

  useEffect(() => {
    if (!playing) return
    const seconds = fragments[playing.index] ?? 0
    const media = mediaRef.current
    if (isFile && media) {
      media.currentTime = startAt
      void media.play().catch(() => undefined)
    }
    const command = (func: string) =>
      frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*')
    const stop = () => {
      media?.pause()
      command('pauseVideo')
      setPlaying(null)
    }
    // Files start at once. YouTube needs a moment to load, so until it reports "playing"
    // a generous fallback runs; its own `end` param also cuts the fragment.
    let timer = window.setTimeout(stop, seconds * 1000 + (isFile ? 0 : visual ? 6000 : 2500))

    // YouTube's iframe API talks over postMessage: start the clock exactly when playback starts,
    // and hide the player the moment it ends (before its end screen shows the title).
    let started = false
    const onMessage = (event: MessageEvent) => {
      if (!ytId || event.source !== frameRef.current?.contentWindow) return
      let data: { event?: string; info?: unknown }
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
      } catch {
        return
      }
      const state =
        data?.event === 'onStateChange'
          ? data.info
          : data?.event === 'infoDelivery'
            ? (data.info as { playerState?: number } | undefined)?.playerState
            : undefined
      if (state === 1 && !started) {
        started = true
        window.clearTimeout(timer)
        timer = window.setTimeout(stop, seconds * 1000)
      }
      // Ended — or paused by YouTube after it started: hide before its overlays (title, "More videos") show.
      if (state === 0 || (state === 2 && started)) stop()
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
    }
  }, [playing, fragments, startAt, isFile, ytId, visual])

  /** Subscribes to the YouTube player's state events once the iframe has loaded. */
  const listen = () =>
    frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'fragment', channel: 'widget' }), '*')
  const ytParams = `enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`

  const play = (index: number) => {
    setPlaying((current) => ({ index, nonce: (current?.nonce ?? 0) + 1 }))
    onPlay?.(index)
  }

  if (!url.trim()) {
    return (
      <div className="media-frame media-error">
        <Icon name="alert" />
        <span>{visual ? 'Додайте посилання на відео' : 'Додайте посилання на трек'}</span>
      </div>
    )
  }

  const seconds = playing ? fragments[playing.index] : 0

  if (visual) {
    const status = playing ? `Фрагмент ${playing.index + 1} · ${seconds} с` : step < 0 ? 'Готові дивитися?' : 'Пауза'
    return (
      <div className={compact ? 'fragment-player is-compact' : 'fragment-player'}>
        <div className={playing ? 'video-screen is-playing' : 'video-screen'}>
          {revealed && ytId ? (
            <iframe
              className="video-frame"
              src={`https://www.youtube.com/embed/${ytId}?start=${startAt}&rel=0`}
              title="Відео"
              allow="autoplay; encrypted-media"
              allowFullScreen
            />
          ) : playing && ytId ? (
            <iframe
              key={playing.nonce}
              ref={frameRef}
              onLoad={listen}
              className="video-frame is-youtube"
              src={`https://www.youtube.com/embed/${ytId}?start=${startAt}&end=${startAt + seconds}&autoplay=1&controls=0&disablekb=1&rel=0&modestbranding=1&iv_load_policy=3&${ytParams}${muted ? '&mute=1' : ''}`}
              title="Фрагмент відео"
              allow="autoplay; encrypted-media"
            />
          ) : null}
          {isFile ? (
            <video ref={mediaRef} className="video-frame" src={url} preload="auto" muted={muted && !revealed} controls={revealed} playsInline />
          ) : null}
          {/* Between fragments the screen goes dark, so nobody studies a paused frame. */}
          {!revealed && !playing ? (
            <div className="video-cover">
              <span className="video-cover-icon" aria-hidden="true">
                🎬
              </span>
              <span>{status}</span>
              {muted ? <span className="tag">без звуку</span> : null}
            </div>
          ) : null}
          {playing ? <span className="video-badge">{status}</span> : null}
        </div>
        {!revealed ? fragmentButtons() : null}
      </div>
    )
  }

  // After the reveal: the answer video if there is one, otherwise the track's own YouTube video.
  const answerSrc = revealUrl.trim() || url
  const answerYt = youtubeId(answerSrc)
  const answerFile = !answerYt && /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(answerSrc)
  const showAnswerVideo = revealed && (answerYt || answerFile)

  return (
    <div className={compact ? 'fragment-player is-compact' : 'fragment-player'}>
      <div className={['music-visual', playing ? 'is-playing' : '', showAnswerVideo ? 'has-video' : ''].join(' ')}>
        {showAnswerVideo && answerYt ? (
          <iframe
            className="music-video"
            src={`https://www.youtube.com/embed/${answerYt}?start=${revealUrl.trim() ? 0 : startAt}&autoplay=${compact ? 0 : 1}&rel=0`}
            title="Відео відповіді"
            allow="autoplay; encrypted-media"
            allowFullScreen
          />
        ) : showAnswerVideo ? (
          <video className="music-video" src={answerSrc} controls autoPlay={!compact} playsInline />
        ) : (
          <>
            <div className="equalizer" aria-hidden="true">
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index} style={{ animationDelay: `${index * 0.11}s` }} />
              ))}
            </div>
            <span className="music-status">
              {playing ? `Фрагмент ${playing.index + 1} · ${seconds} с` : step < 0 ? 'Готові слухати?' : 'Пауза'}
            </span>
            {playing && ytId ? (
              <iframe
                key={playing.nonce}
                ref={frameRef}
                onLoad={listen}
                className="music-hidden-frame"
                src={`https://www.youtube.com/embed/${ytId}?start=${startAt}&end=${startAt + seconds}&autoplay=1&controls=0&${ytParams}`}
                title="Фрагмент треку"
                allow="autoplay; encrypted-media"
              />
            ) : null}
          </>
        )}
        {isFile && !showAnswerVideo ? <audio ref={mediaRef} src={url} preload="auto" controls={revealed} /> : null}
      </div>

      {!revealed ? fragmentButtons() : null}
    </div>
  )

  function fragmentButtons() {
    return (
      <div className="fragment-buttons" role="group" aria-label="Фрагменти">
        {fragments.map((length, index) => {
          const locked = index > step + 1
          const played = index <= step
          return (
            <button
              key={index}
              type="button"
              className={['fragment-btn', played ? 'is-played' : '', index === step + 1 ? 'is-next' : ''].join(' ')}
              disabled={locked || !onPlay}
              onClick={() => play(index)}
            >
              <Icon name={played ? 'restart' : 'play'} size={12} />
              {length} с
            </button>
          )
        })}
      </div>
    )
  }
}
