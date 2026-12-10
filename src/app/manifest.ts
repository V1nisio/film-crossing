import type { MetadataRoute } from 'next'

/** Permite "Adicionar à tela inicial" no celular, com cara de app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Film Crossing — pipoca a dois',
    short_name: 'Film Crossing',
    description: 'Filmes pra ver juntinhos: cruzem gostos, filtrem pelos seus streamings e montem as listas do casal ao vivo.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#150910',
    theme_color: '#150910',
    lang: 'pt-BR',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
