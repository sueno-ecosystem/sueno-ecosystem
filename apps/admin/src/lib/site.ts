export const DEFAULT_SITE_URL = "https://galenesleep.com";
export const DEFAULT_ADMIN_URL = "https://admin.galenesleep.com";
export const DEFAULT_MEDIA_BASE_URL = "https://media.galenesleep.com";
export const GALENE_HELLO_EMAIL = "hola@galenesleep.com";
export const GALENE_SUPPORT_EMAIL = "soporte@galenesleep.com";

export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
    process.env.NEXT_PUBLIC_WEB_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_SITE_URL
  );
}

export function getAdminUrl(): string {
  return (
    process.env.NEXT_PUBLIC_ADMIN_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_ADMIN_URL
  );
}

export function getMediaBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_MEDIA_BASE_URL
  );
}
