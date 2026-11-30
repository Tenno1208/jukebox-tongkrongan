import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Jukebox Tongkrongan — Live Collaborative Music',
    short_name: 'Jukebox',
    description: 'Request lagu bareng, live karaoke lirik sinkron, wireless mic HP, dan AI Radio DJ untuk tongkrongan.',
    start_url: '/',
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#10b981',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}