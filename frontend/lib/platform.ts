// Which build is running: the static mobile app (Capacitor) or the website.
export const IS_MOBILE_BUILD = process.env.NEXT_PUBLIC_BUILD_TARGET === 'mobile';
