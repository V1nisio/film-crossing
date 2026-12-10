import type { MetadataRoute } from 'next'

/** Permite "Adicionar à tela inicial" no celular, com cara de app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pipoca a Dois',
    short_name: 'Pipoca a Dois',
    description: 'Filmes pra ver juntinhos: cruze gostos, filtre pelos seus streamings e decidam juntos.',
    start_url: '/',
    display: 'standalone',
    background_color: '#150910',
    theme_color: '#150910',
    lang: 'pt-BR',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
