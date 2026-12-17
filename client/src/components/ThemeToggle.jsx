import { useState } from 'react'

const currentTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

// Açık/koyu tema arasında geçiş yapar; tercih tarayıcıda saklanır.
export default function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme)

  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('theme', next)
    } catch {
      /* depolama kapalıysa tercih kaydedilmez, tema yine de değişir */
    }
    setTheme(next)
  }

  return (
    <button type="button" className="btn btn-ghost" onClick={toggle}>
      {theme === 'dark' ? '☀ Açık tema' : '☾ Koyu tema'}
    </button>
  )
}
