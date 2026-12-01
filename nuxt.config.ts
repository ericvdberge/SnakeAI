// Layers in ./layers are auto-registered by Nuxt 4:
//   layers/snake  -> the snake game (logic, RL environment, board, /play page)
//   layers/neural -> neural network, DQN reinforcement learning, training worker, 3D visuals
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  ssr: false,
  devtools: { enabled: false },
  css: ['katex/dist/katex.min.css', '~/assets/css/main.css'],
  app: {
    head: {
      title: 'SnakeAI · Neural Dashboard',
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=JetBrains+Mono:wght@400;600&display=swap' },
      ],
    },
  },
  vite: {
    worker: { format: 'es' },
  },
})
