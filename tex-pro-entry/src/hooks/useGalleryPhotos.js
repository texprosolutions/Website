import { useEffect, useState } from 'react';
import { listPhotos, watchPhotos } from '@/api/gallery';

export function useGalleryPhotos() {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let revision = 0;
    let timer;
    const load = async () => {
      const current = ++revision;
      try {
        const list = await listPhotos();
        if (active && current === revision) setPhotos(list);
      } catch (error) {
        console.error('Could not load gallery photos.', error.message);
      } finally {
        if (active && current === revision) setLoading(false);
      }
    };

    void load();
    const unwatch = watchPhotos(() => {
      clearTimeout(timer);
      timer = setTimeout(load, 150);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      unwatch?.();
    };
  }, []);

  return { photos, loading };
}
