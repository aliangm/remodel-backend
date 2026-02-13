export const buildUploadPath = (filename: string) => `/uploads/${filename}`;

export const getPublicUrl = (path?: string | null) => {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const baseUrl = process.env.PUBLIC_API_URL ?? 'http://localhost:4000';
  return `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
};
