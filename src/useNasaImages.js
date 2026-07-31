import { useEffect, useState } from 'react'

// NASA's APOD API. `count=N` returns N *random* pictures in a single request,
// so one call covers a whole session — DEMO_KEY's rate limit is never an issue.
// Optional: put your own free key (api.nasa.gov) in .env as VITE_NASA_KEY.
const KEY = import.meta.env.VITE_NASA_KEY || 'DEMO_KEY'
const URL = `https://api.nasa.gov/planetary/apod?api_key=${KEY}&count=30&thumbs=true`

function preload(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = src
  })
}

export default function useNasaImages() {
  const [images, setImages] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false

    fetch(URL)
      .then((r) => {
        if (!r.ok) throw new Error(`NASA API returned ${r.status}`)
        return r.json()
      })
      .then(async (list) => {
        const usable = list
          .filter((d) => d.media_type === 'image' || d.thumbnail_url)
          .map((d) => ({
            src: d.media_type === 'image' ? d.url : d.thumbnail_url,
            title: d.title,
            date: d.date,
            copyright: d.copyright?.trim(),
          }))

        // Show the first image as soon as it's decoded, then fill in the rest
        // so transitions never flash a half-loaded frame.
        if (usable[0]) {
          await preload(usable[0].src)
          if (!cancelled) setImages(usable.slice(0, 1))
        }
        const ok = []
        for (const item of usable) {
          if (cancelled) return
          if (await preload(item.src)) {
            ok.push(item)
            setImages([...ok])
          }
        }
      })
      .catch((e) => !cancelled && setError(e.message))

    return () => {
      cancelled = true
    }
  }, [])

  return { images, error }
}
