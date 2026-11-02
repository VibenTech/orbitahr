/** Admin previews use the authenticated byte endpoint for unpublished CMS media. */
export function cmsMediaPreviewUrl(url: string): string {
  const match=/^\/api\/public\/(?:content\/)?media\/([a-zA-Z0-9_-]+)$/.exec(url);
  return match ? `/api/platform/cms/media/${match[1]}/file` : url;
}
