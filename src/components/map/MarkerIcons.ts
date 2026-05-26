import L from 'leaflet';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { Navigation } from 'lucide-react';
import { CATEGORY_STYLES } from '../../constants/categories';
import { getWeatherInfo } from '../../weatherIcons';

export const createUserIcon = () => {
  const iconHtml = renderToString(
    React.createElement('div', { className: 'relative flex items-center justify-center w-12 h-12' },
      React.createElement('div', { className: 'absolute inset-0 bg-blue-500 rounded-full animate-ping opacity-30' }),
      React.createElement('div', { className: 'relative flex items-center justify-center w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 border-[3px] border-white rounded-full shadow-2xl' },
        React.createElement(Navigation, { className: 'w-5 h-5 text-white fill-white' })
      )
    )
  );

  return L.divIcon({
    html: iconHtml,
    className: '',
    iconSize: L.point(48, 48),
    iconAnchor: L.point(24, 24),
  });
};

export const createMarkerIcon = (
  type: string,
  weather?: { temp: number; code: number },
  isSelected?: boolean,
  isDarkMode?: boolean,
) => {
  const style = CATEGORY_STYLES[type] || CATEGORY_STYLES['Annat'];

  if (weather) {
    const weatherInfo = getWeatherInfo(weather.code);
    const bg = isSelected ? style.color : (isDarkMode ? '#1e293b' : 'white');
    const borderColor = isSelected ? (isDarkMode ? '#38bdf8' : 'white') : style.color;
    const textColor = isSelected ? 'white' : (isDarkMode ? '#f8fafc' : style.color);
    return L.divIcon({
      html: `
        <div style="
          background-color: ${bg};
          padding: 2px 4px 2px 2px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          gap: 6px;
          border: 2px solid ${borderColor};
          box-shadow: ${isSelected ? '0 0 0 4px rgba(56, 189, 248, 0.5), 0 8px 16px rgba(0,0,0,0.3)' : '0 4px 8px rgba(0,0,0,0.15)'};
          color: ${textColor};
          font-weight: 900;
          font-size: 11px;
          font-family: inherit;
          transform: ${isSelected ? 'scale(1.15)' : 'none'};
          transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
          transform-origin: bottom center;
        ">
          <div style="width: 20px; height: 20px; border-radius: 10px; background-color: ${isSelected ? 'rgba(255,255,255,0.2)' : weatherInfo.bg}; color: ${isSelected ? 'white' : weatherInfo.color}; display:flex; align-items:center; justify-content:center;">
             ${weatherInfo.svg}
          </div>
          <span>${weather.temp}°</span>
        </div>
      `,
      className: 'weather-marker',
      iconSize: L.point(54, 28, true),
      iconAnchor: L.point(27, 28, true),
    });
  }

  return L.divIcon({
    html: `
      <div style="
        background-color: ${style.color};
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg) ${isSelected ? 'scale(1.2)' : 'none'};
        display: flex;
        align-items: center;
        justify-content: center;
        border: ${isSelected ? '3px solid white' : '2px solid white'};
        box-shadow: ${isSelected ? '0 0 0 4px rgba(56, 189, 248, 0.5), 0 8px 16px rgba(0,0,0,0.3)' : '0 4px 6px rgba(0,0,0,0.2)'};
        transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        transform-origin: center center;
      ">
        <div style="transform: rotate(45deg); color: white;">
           <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
             ${type === 'Gästhamn' ? '<path d="M12 22V8M5 12h14M12 22c4.5 0 7-3.5 7-7 0-4-2-7-7-7s-7 3-7 7c0 3.5 2.5 7 7 7Z"/>' :
               type === 'Ställplats' ? '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-4.2a2 2 0 0 0-.2-1l-2.4-4.8a2 2 0 0 0-1.7-1H15v12Z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>' :
               '<path d="m7 20 5-15 5 15"/><path d="m8 18h8"/>'
             }
           </svg>
        </div>
      </div>
    `,
    className: 'custom-marker-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};
