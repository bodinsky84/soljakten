export const getWeatherInfo = (code: number) => {
  // SVG strings based on Lucide-react path data, size 24x24, stroke 2
  if (code <= 0) {
    // Sun
    return {
      color: '#f59e0b', // amber-500
      bg: '#fffbf1', // amber-50
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`
    };
  } else if (code <= 2) {
    // CloudSun
    return {
      color: '#f59e0b',
      bg: '#fffbf1',
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.94 14A5 5 0 0 0 18 9h-1.26a8 8 0 0 0-11.62 9"/><path d="M12 20a4 4 0 0 0 4-4H6a4 4 0 1 0 0 8h9a5 5 0 0 0 5-5v-1"/><path d="m2 12h2"/><path d="m6.34 17.66-1.41 1.41"/></svg>`
    };
  } else if (code <= 3) {
    // Cloud
    return {
      color: '#94a3b8', // slate-400
      bg: '#f8fafc', // slate-50
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`
    };
  } else if (code === 45 || code === 48) {
    // CloudFog
    return {
      color: '#94a3b8',
      bg: '#f8fafc',
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7"/><path d="M17 21H9"/></svg>`
    };
  } else if (code <= 57) {
    // CloudDrizzle
    return {
      color: '#38bdf8', // sky-400
      bg: '#f0f9ff', // sky-50
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M8 19v2"/><path d="M8 13v2"/><path d="M16 19v2"/><path d="M16 13v2"/><path d="M12 21v2"/><path d="M12 15v2"/></svg>`
    };
  } else if (code <= 67 || (code >= 80 && code <= 82)) {
    // CloudRain
    return {
      color: '#0ea5e9', // sky-500
      bg: '#f0f9ff',
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/></svg>`
    };
  } else if (code <= 77 || (code >= 85 && code <= 86)) {
    // CloudSnow
    return {
      color: '#7dd3fc', // sky-300
      bg: '#f0f9ff',
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M8 15h.01"/><path d="M8 19h.01"/><path d="M12 17h.01"/><path d="M12 21h.01"/><path d="M16 15h.01"/><path d="M16 19h.01"/></svg>`
    };
  } else {
    // CloudLightning
    return {
      color: '#8b5cf6', // violet-500
      bg: '#f5f3ff', // violet-50
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/></svg>`
    };
  }
};
