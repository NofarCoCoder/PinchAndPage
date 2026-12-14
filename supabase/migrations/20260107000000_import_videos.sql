-- Video import: the private import-temp bucket also takes short videos
-- (a saved TikTok, Reel or phone recording). Files stay under "<user-id>/…"
-- (existing policies) and the import-video function deletes them after reading.
update storage.buckets
set
  file_size_limit = 104857600, -- 100 MB
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic',
    'video/mp4', 'video/quicktime', 'video/webm'
  ]
where id = 'import-temp';
