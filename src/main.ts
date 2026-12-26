import { mount } from 'svelte'
import './lib/themes.css'
import App from './App.svelte'

mount(App, { target: document.getElementById('app')! })

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Offline use is unavailable:', e))
}
