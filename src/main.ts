import { mount } from 'svelte'
import './lib/themes.css'
import App from './App.svelte'

mount(App, { target: document.getElementById('app')! })

// The Mac app has its files built in, so only the browser version needs this.
if (import.meta.env.PROD && location.protocol.startsWith('http') && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Offline use is unavailable:', e))
}
