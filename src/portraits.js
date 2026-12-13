// Original helmet silhouettes. These are rendered at both badge and roster size.
const shell = [
  '<path fill="#285765" d="M8 29 6 12 14 17 24 5 45 5 55 21 45 40Z"/><path fill="#d7fff4" d="M10 23 21 9 42 6 49 12 27 14 20 26Z"/><path fill="currentColor" d="m13 23 19-11 12 2-9 4-15 9Z"/>',
  '<path fill="#5b2f27" d="M5 25 16 7 26 9 33 2 43 11 50 9 54 27 35 41 13 44Z"/><path fill="currentColor" d="m11 29 5-18 9 2 6-9 4 11 11-5-3 8-13 5Z"/><path fill="#ffdda7" d="m27 20 10-8-4 7 12-5-7 8Z"/>',
  '<path fill="#473272" d="M8 35 3 15 17 21 18 5 30 12 48 5 45 15 53 16 55 35 28 46Z"/><path fill="currentColor" d="M10 18 16 25 23 7 26 20 47 8 38 22 19 37Z"/><path fill="#dfd7ff" d="M29 22 44 13 37 21 51 19 40 26Z"/>',
]
export function portrait(i) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M0 0H64V64H0Z" fill="#274050"/>
  <path d="M0 0H64L0 54Z" fill="currentColor" opacity=".48"/>
  <path d="M64 26V64H7Z" fill="currentColor" opacity=".25"/>
  <path fill="#101b2f" d="M0 64 3 57 19 48 23 30 41 31 44 52 61 64Z"/>
  <path fill="currentColor" d="M3 58 16 51 38 64H14Z"/>
  ${shell[i]}
  <path fill="#101e2a" d="M12 28 27 19 49 17 55 25 54 33 48 36 49 46 42 54 32 53 16 41Z"/>
  <path fill="#83afbe" d="M18 27 32 19 49 18 54 26 43 23 27 28Z"/>
  <path fill="currentColor" d="M25 31 40 26 54 26 51 30 37 35Z"/>
  <path fill="white" d="M38 29 54 26 48 30 40 31Z"/>
  <path fill="#41667a" d="M23 36 36 40 48 35 44 46 38 52 30 47Z"/>
  <path fill="#13293b" d="M30 39 39 45 46 40 42 49 36 48Z"/>
  <path fill="currentColor" d="M12 35 19 28 26 35 20 45 12 44Z"/>
  <path fill="#214352" d="M14 37 21 32 23 36 19 41 15 41Z"/>
  <path fill="#b9d9dc" d="m16 44 5 1 10 10-6-2Z"/></svg>`
}
