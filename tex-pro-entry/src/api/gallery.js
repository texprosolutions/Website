import { dataOrThrow, supabase, websiteClient } from './supabase';

export function websiteMedia(path) {
  return supabase?.storage.from('website-media').getPublicUrl(path).data.publicUrl;
}

export async function listPhotos() {
  const photos = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const page = dataOrThrow(await websiteClient().from('gallery_photos')
      .select('id,image_url,category,sort_order,description')
      .is('archived_at', null).order('sort_order').order('created_at', { ascending: false })
      .order('id').range(offset, offset + pageSize - 1));

    photos.push(...page.map(({ image_url, sort_order, ...photo }) => ({
      ...photo, imageUrl: image_url, sortOrder: sort_order,
    })));
    if (page.length < pageSize) return photos;
  }
}

export async function listVideos() {
  return dataOrThrow(await websiteClient().from('gallery_videos')
    .select('id,title,category,video_url,thumbnail_url,location,year,description,is_featured')
    .order('created_at', { ascending: false }).limit(200));
}

export function watchPhotos(onChange) {
  if (!supabase) return;
  const channel = supabase.channel('website-gallery-' + crypto.randomUUID())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'gallery_photos' }, onChange)
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export async function updatePhoto(id, patch) {
  dataOrThrow(await websiteClient().from('gallery_photos').update(patch)
    .eq('id', id).select('id').single());
}

export async function reorderPhotos(entries) {
  dataOrThrow(await websiteClient().rpc('reorder_website_photos', {
    entries: entries.map(({ id, sortOrder }) => ({ id, sort_order: sortOrder })),
  }));
}

const acceptedMedia = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export function validateMedia(file, type) {
  if (!file.type.startsWith(type + '/') || !acceptedMedia[file.type]) {
    throw new Error('Select a supported image or video file.');
  }
  if (!file.size || file.size > 50 * 1024 * 1024) {
    throw new Error('Select a file between 1 byte and 50 MB.');
  }
}

async function uploadMedia(file) {
  const path = 'uploads/' + crypto.randomUUID() + '.' + acceptedMedia[file.type];
  dataOrThrow(await websiteClient().storage.from('website-media').upload(path, file, {
    contentType: file.type,
  }));
  return websiteMedia(path);
}

export async function publishPhoto(file, category, sortOrder) {
  validateMedia(file, 'image');
  const image_url = await uploadMedia(file);
  dataOrThrow(await websiteClient().from('gallery_photos')
    .insert({ image_url, category, sort_order: sortOrder }));
}

export async function publishVideo(file, poster, details) {
  validateMedia(file, 'video');
  if (poster) validateMedia(poster, 'image');
  const video_url = await uploadMedia(file);
  const thumbnail_url = poster ? await uploadMedia(poster) : null;
  dataOrThrow(await websiteClient().from('gallery_videos')
    .insert({ ...details, video_url, thumbnail_url }));
}
