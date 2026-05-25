/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { renderToString } from 'react-dom/server';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Sun, 
  Wind,
  Navigation, 
  Calendar, 
  Tent, 
  PawPrint, 
  Phone, 
  Globe, 
  Info,
  Compass,
  Star,
  Search,
  Zap,
  Anchor,
  Truck,
  Heart,
  X,
  Share2,
  TrendingUp,
  Wifi,
  Droplets,
  ShowerHead,
  Sparkles,
  Settings2,
  Lightbulb,
  User,
  Flame,
  Gamepad2,
  Accessibility,
  LogOut,
  Plus,
  Minus,
  ChevronDown,
  Check,
  Trash2,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  CloudLightning,
  Shield,
  Cookie,
  Moon,
  Sunrise,
  Sunset
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { getRouteSuggestion, RouteSuggestion, getAiTip, getDailySunTip } from './services/aiService';
import { getWeatherInfo } from './weatherIcons';

// Fix for default Leaflet marker icons
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// --- Types ---
interface Place {
  id: number;
  name: string;
  lat: number;
  lon: number;
  type: string;
  description: string;
  website?: string;
  phone?: string;
  image_url?: string;
  image_urls?: string; // JSON
  pets_allowed: number;
  has_electricity?: number;
  has_water?: number;
  has_shower?: number;
  has_wifi?: number;
  has_latrine?: number;
  has_grill?: number;
  has_playground?: number;
  is_accessible?: number;
}

interface FavoriteDetail {
  placeId: number;
  tags: string[];
  notes: string;
}

interface Weather {
  temp: number;
  wind: number;
  condition?: string;
  daily?: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weathercode: number[];
    sunrise?: string[];
    sunset?: string[];
  };
}

interface Event {
  name: string;
  date: string;
  url: string;
  venue?: string;
}

interface User {
  id: number;
  username: string;
}

interface GooglePlaceData {
  rating?: number;
  userRatingCount?: number;
  image_urls?: string[];
  realName?: string;
}

// --- Components ---

const GpsControl = ({ onLocate, hasOpenPanel }: { onLocate: (lat: number, lon: number) => void, hasOpenPanel: boolean }) => {
  const map = useMap();
  
  const locate = () => {
    map.locate().on('locationfound', (e) => {
      onLocate(e.latlng.lat, e.latlng.lng);
      map.flyTo(e.latlng, 13);
    });
  };

  return (
    <button 
      onClick={locate}
      className={`absolute bottom-6 z-[1000] bg-white p-4 rounded-3xl shadow-xl hover:bg-slate-50 active:scale-95 transition-all flex items-center justify-center border border-slate-100 ${hasOpenPanel ? 'right-6 lg:right-[480px]' : 'right-6'}`}
      title="Min position"
    >
      <Compass className="w-6 h-6 text-sun-orange" />
    </button>
  );
};

const MapZoomControls = ({ hasOpenPanel }: { hasOpenPanel: boolean }) => {
  const map = useMap();
  
  return (
    <div className={`absolute bottom-24 z-[1000] flex flex-col gap-2 transition-all ${hasOpenPanel ? 'right-6 lg:right-[480px]' : 'right-6'}`}>
      <button 
        onClick={() => map.zoomIn()}
        className="bg-white p-3 rounded-2xl shadow-xl hover:bg-slate-50 active:scale-95 transition-all flex items-center justify-center border border-slate-100"
        title="Zooma in"
      >
        <Plus className="w-5 h-5 text-slate-700" />
      </button>
      <button 
        onClick={() => map.zoomOut()}
        className="bg-white p-3 rounded-2xl shadow-xl hover:bg-slate-50 active:scale-95 transition-all flex items-center justify-center border border-slate-100"
        title="Zooma ut"
      >
        <Minus className="w-5 h-5 text-slate-700" />
      </button>
    </div>
  );
};


// --- Constants & Helpers ---

const SWEDISH_LOCATIONS: Record<string, [number, number]> = {
  "stockholm": [59.3293, 18.0686],
  "göteborg": [57.7089, 11.9746],
  "goteborg": [57.7089, 11.9746],
  "malmö": [55.6050, 13.0038],
  "malmo": [55.6050, 13.0038],
  "uppsala": [59.8586, 17.6389],
  "västerås": [59.6099, 16.5448],
  "vasteras": [59.6099, 16.5448],
  "örebro": [59.2753, 15.2134],
  "orebro": [59.2753, 15.2134],
  "linköping": [58.4108, 15.6214],
  "linkoping": [58.4108, 15.6214],
  "helsingborg": [56.0465, 12.6945],
  "jönköping": [57.7826, 14.1618],
  "jonkoping": [57.7826, 14.1618],
  "norrköping": [58.5877, 16.1880],
  "norrkoping": [58.5877, 16.1880],
  "gävle": [60.6749, 17.1413],
  "gavle": [60.6749, 17.1413],
  "umeå": [63.8258, 20.2630],
  "umea": [63.8258, 20.2630],
  "luleå": [65.5848, 22.1567],
  "lulea": [65.5848, 22.1567],
  "karlskrona": [56.1612, 15.5869],
  "karlstad": [59.3793, 13.5036],
  "halmstad": [56.6744, 12.8578],
  "visby": [57.6348, 18.2948],
  "kalmar": [56.6634, 16.3568],
  "borgholm": [56.8790, 16.6540],
  "ystad": [55.4295, 13.8200],
  "trosa": [58.8978, 17.5501],
  "mora": [61.0049, 14.5373],
  "falun": [60.6031, 15.6254],
  "sundsvall": [62.3908, 17.3069],
  "östersund": [63.1767, 14.6361],
  "ostersund": [63.1767, 14.6361],
  "kiruna": [67.8558, 20.2253],
  "piteå": [65.3172, 21.4794],
  "pitea": [65.3172, 21.4794],
  "stromstad": [58.9384, 11.1714],
  "strömstad": [58.9384, 11.1714],
  "marstrand": [57.8858, 11.5837],
  "sandhamn": [59.2889, 18.9142],
  "smögen": [58.3541, 11.2269],
  "smogen": [58.3541, 11.2269],
  "bua": [57.2405, 12.1130],
  "gränna": [58.0255, 14.4622],
  "granna": [58.0255, 14.4622],
  "landskrona": [55.8708, 12.8302],
  "stegeborg": [58.4411, 16.5983],
  "kolmården": [58.6475, 16.4447],
  "kolmarden": [58.6475, 16.4447],
  "böda": [57.2796, 17.0483],
  "boda": [57.2796, 17.0483],
  "leksand": [60.7420, 14.9920],
  "kneippbyn": [57.6083, 18.2394],
  "åre": [63.3934, 13.0673],
  "are": [63.3934, 13.0673],
};

const CATEGORY_STYLES: Record<string, { color: string, icon: any, fallback: string }> = {
  'Camping': { 
    color: '#f97316', 
    icon: Tent, 
    fallback: '/fallback/camping.jpg' 
  },
  'Ställplats': { 
    color: '#34d399', 
    icon: Truck, 
    fallback: '/fallback/stallplats.jpg' 
  },
  'Gästhamn': { 
    color: '#0ea5e9', 
    icon: Anchor, 
    fallback: '/fallback/gasthamn.jpg' 
  },
  'Annat': { 
    color: '#94a3b8', 
    icon: Info, 
    fallback: '/fallback/camping.jpg' 
  }
};

const createUserIcon = () => {
  const iconHtml = renderToString(
    <div className="relative flex items-center justify-center w-12 h-12">
      <div className="absolute inset-0 bg-blue-500 rounded-full animate-ping opacity-30"></div>
      <div className="relative flex items-center justify-center w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 border-[3px] border-white rounded-full shadow-2xl">
        <Navigation className="w-5 h-5 text-white fill-white" />
      </div>
    </div>
  );
  
  return L.divIcon({
    html: iconHtml,
    className: '',
    iconSize: L.point(48, 48),
    iconAnchor: L.point(24, 24),
  });
};

const createMarkerIcon = (type: string, weather?: {temp: number, code: number}, isSelected?: boolean, isDarkMode?: boolean) => {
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
      iconAnchor: L.point(27, 28, true), // Adjusted anchor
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
    popupAnchor: [0, -32]
  });
};

const FacilityIcon = ({ icon, label, active }: { icon: React.ReactNode, label: string, active: boolean }) => (
  <div className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all ${active ? 'bg-sky-600 border-sky-600 text-white shadow-lg shadow-sky-600/30' : 'bg-white border-slate-100 text-slate-400 hover:border-sky-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-500 dark:hover:border-sky-600'}`}>
    {icon}
    <span className="text-[8px] font-black uppercase tracking-widest">{label}</span>
  </div>
);

const FlyToMarker = ({ place }: { place: Place | null }) => {
  const map = useMap();
  useEffect(() => {
    if (place) {
      const zoom = 14;
      const targetPoint = map.project([place.lat, place.lon], zoom);
      
      const isDesktop = window.innerWidth >= 1024;
      if (isDesktop) {
        // detail panel is 450px on the right, so we offset the map center 225px to the right
        targetPoint.x += 225;
      } else {
        // detail panel is large on the bottom, so offset the map center down
        targetPoint.y += window.innerHeight * 0.3;
      }
      
      const newCenter = map.unproject(targetPoint, zoom);
      map.flyTo(newCenter, zoom, { animate: true, duration: 1.5 });
    }
  }, [place, map]);
  return null;
};

const FitRouteBounds = ({ coords }: { coords: [number, number][] }) => {
  const map = useMap();
  useEffect(() => {
    if (coords && coords.length > 1) {
      map.fitBounds(coords, { padding: [60, 60], maxZoom: 8, animate: true, duration: 2.0 });
    }
  }, [coords, map]);
  return null;
};

const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';


export default function App() {
  const [hasAcceptedGDPR, setHasAcceptedGDPR] = useState(() => {
    return localStorage.getItem('gdpr_consent') === 'true';
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('soljakten_dark_mode') === 'true';
  });
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [loadingAiTip, setLoadingAiTip] = useState(false);
  const [aiTip, setAiTip] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [apiErrors, setApiErrors] = useState<string[]>([]);
  const [placesWeather, setPlacesWeather] = useState<Record<number, {temp: number, code: number}>>({});
  const [filterPets, setFilterPets] = useState(false);
  const [filterElectricity, setFilterElectricity] = useState(false);
  const [filterWater, setFilterWater] = useState(false);
  const [filterShower, setFilterShower] = useState(false);
  const [filterWifi, setFilterWifi] = useState(false);
  const [filterLatrine, setFilterLatrine] = useState(false);
  const [filterGrill, setFilterGrill] = useState(false);
  const [filterPlayground, setFilterPlayground] = useState(false);
  const [filterAccess, setFilterAccess] = useState(false);
  const [filterTypes, setFilterTypes] = useState<string[]>([]); // Default to empty to avoid clutter
  const [favorites, setFavorites] = useState<number[]>(() => {
    const saved = localStorage.getItem('soljakten_favorites');
    if (!saved) return [];
    try { 
      const parsed = JSON.parse(saved); 
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<RouteSuggestion | null>(null);
  const [aiCategoryUsed, setAiCategoryUsed] = useState<string>("");
  const [isPlanning, setIsPlanning] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [isAdmin, setIsAdmin] = useState(true); // Enabled for demo purposes as requested
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [dailySunTip, setDailySunTip] = useState<string | null>(null);
  const [showDailySunTip, setShowDailySunTip] = useState(true);
  const [savedRoutes, setSavedRoutes] = useState<any[]>([]);
  const [adminStats, setAdminStats] = useState<any>(null);

  useEffect(() => {
    if (showAdminModal && isAdmin) {
      fetch('/php/admin/dashboard.php')
        .then(res => res.json())
        .then(setAdminStats)
        .catch(() => {});
    }
  }, [showAdminModal, isAdmin]);
  const [aiHolidayType, setAiHolidayType] = useState<string>('husbil'); // husbil, tält, båt
  const [nearbySights, setNearbySights] = useState<string[]>([]);
  const [favoriteDetails, setFavoriteDetails] = useState<Record<number, FavoriteDetail>>(() => {
    const saved = localStorage.getItem('soljakten_favorite_details');
    if (!saved) return {};
    try { 
      const parsed = JSON.parse(saved); 
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch { return {}; }
  });
  const [placeToConfirmFavorite, setPlaceToConfirmFavorite] = useState<number | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showFullscreenImage, setShowFullscreenImage] = useState(false);
  const [googleData, setGoogleData] = useState<GooglePlaceData | null>(null);
  
  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login'|'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  
  // AI Plan start point
  const [aiStartLocation, setAiStartLocation] = useState('');

  // Memoized route coordinates calculation matching AI suggestions to known points
  const routeCoords = useMemo(() => {
    if (!aiSuggestion) return [];
    const list: [number, number][] = [];

    const lookup = (nameStr: string): [number, number] | null => {
      const cleanName = nameStr.toLowerCase().trim();
      if (!cleanName) return null;

      // 1. Try static cities/regions index
      if (SWEDISH_LOCATIONS[cleanName]) {
        return SWEDISH_LOCATIONS[cleanName];
      }
      
      for (const key of Object.keys(SWEDISH_LOCATIONS)) {
        if (cleanName.includes(key) || key.includes(cleanName)) {
          return SWEDISH_LOCATIONS[key];
        }
      }

      // 2. Try campsite database name match
      const pMatch = places.find(p => {
        const pName = p.name.toLowerCase();
        return pName.includes(cleanName) || cleanName.includes(pName);
      });
      if (pMatch) {
         return [parseFloat(pMatch.lat as any), parseFloat(pMatch.lon as any)];
      }

      return null;
    };

    // Start location (either typed startLocation or current gps)
    if (aiStartLocation) {
      const startC = lookup(aiStartLocation);
      if (startC) {
        list.push(startC);
      } else if (userLocation) {
        list.push(userLocation);
      }
    } else if (userLocation) {
      list.push(userLocation);
    }

    // Intermediary stops along the way
    if (Array.isArray(aiSuggestion.placesAlongWay)) {
      aiSuggestion.placesAlongWay.forEach(placeName => {
        const c = lookup(placeName);
        if (c) list.push(c);
      });
    }

    // Slutdestination
    if (aiSuggestion.destination) {
      const destC = lookup(aiSuggestion.destination);
      if (destC) {
        list.push(destC);
      }
    }

    return list;
  }, [aiSuggestion, places, aiStartLocation, userLocation]);

  const [routeWeatherCodes, setRouteWeatherCodes] = useState<number[]>([]);

  useEffect(() => {
    if (routeCoords.length === 0) {
      setRouteWeatherCodes([]);
      return;
    }
    const fetchRouteWeather = async () => {
      try {
        const lats = routeCoords.map(c => c[0]).join(',');
        const lons = routeCoords.map(c => c[1]).join(',');
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current_weather=true`);
        const data = await res.json();
        const weatherArray = Array.isArray(data) ? data : [data];
        const codes = weatherArray.map(w => w?.current_weather?.weathercode ?? 0);
        setRouteWeatherCodes(codes);
      } catch (e) {
        console.error("Failed to fetch route weather:", e);
        // Fallback: assume all clear skies (0)
        setRouteWeatherCodes(new Array(routeCoords.length).fill(0));
      }
    };
    fetchRouteWeather();
  }, [routeCoords]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('soljakten_dark_mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('soljakten_dark_mode', 'false');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (apiErrors.length > 0) {
      const timer = setTimeout(() => {
        setApiErrors([]);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [apiErrors]);

  useEffect(() => {
    getDailySunTip(userLocation).then(setDailySunTip);
  }, [userLocation]);

  // Fetch places with offline fallback
  useEffect(() => {
    const cachedPlaces = localStorage.getItem('soljakten_places');
    if (cachedPlaces) {
      try {
        const parsed = JSON.parse(cachedPlaces);
        if (Array.isArray(parsed)) {
          setPlaces(parsed);
        }
      } catch (e) {
        // invalid cache
      }
    }
    
    if (navigator.onLine) {
      fetch('/php/filters.php')
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setPlaces(data);
            localStorage.setItem('soljakten_places', JSON.stringify(data));
          } else {
            throw new Error("Invalid format");
          }
        })
        .catch(err => {
          console.error(err);
          setApiErrors(prev => [...prev, "Kunde inte hämta de senaste platserna (nätverksfel)."]);
        });
    }
  }, []);

  // Fetch weather for all places
  useEffect(() => {
    if (places.length > 0 && navigator.onLine) {
      const fetchGlobalWeather = async () => {
        const result: Record<number, {temp: number, code: number}> = {};
        try {
          for (let i = 0; i < places.length; i += 100) {
            const chunk = places.slice(i, i + 100);
            const lats = chunk.map(p => p.lat).join(',');
            const lons = chunk.map(p => p.lon).join(',');
            const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current_weather=true`);
            const wData = await res.json();
            const weatherArray = Array.isArray(wData) ? wData : [wData];
            chunk.forEach((p, index) => {
              const fw = weatherArray[index]?.current_weather;
              if (fw) {
                result[p.id] = { temp: Math.round(fw.temperature), code: fw.weathercode };
              }
            });
          }
          setPlacesWeather(result);
          localStorage.setItem('soljakten_weather', JSON.stringify({ timestamp: Date.now(), data: result }));
        } catch (e) {
            console.error("Could not fetch global weather", e);
        }
      };

      const cached = localStorage.getItem('soljakten_weather');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object' && typeof parsed.timestamp === 'number' && parsed.data && typeof parsed.data === 'object' && Date.now() - parsed.timestamp < 2 * 3600 * 1000) {
            setPlacesWeather(parsed.data);
          } else {
            fetchGlobalWeather();
          }
        } catch (e) {
          fetchGlobalWeather();
        }
      } else {
        fetchGlobalWeather();
      }
    }
  }, [places]);

  useEffect(() => {
    const handleStatus = () => setIsOffline(!navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  // Fetch true favorites on login
  useEffect(() => {
    if (user) {
      fetch(`/php/auth/favorites.php?userId=${user.id}`)
        .then(res => res.json())
        .then(data => {
          if (data.favorites) {
            setFavorites(data.favorites);
            localStorage.setItem('soljakten_favorites', JSON.stringify(data.favorites));
          }
          if (data.details) {
            const detailsMap: Record<number, FavoriteDetail> = {};
            data.details.forEach((d: FavoriteDetail) => {
              detailsMap[d.placeId] = d;
            });
            setFavoriteDetails(detailsMap);
          }
        });
    }
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const endpoint = authMode === 'login' ? '/php/auth/login.php' : '/php/auth/register.php';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setUser(data.user);
      setShowAuthModal(false);
      setUsername('');
      setPassword('');
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setFavorites([]);
    setFavoriteDetails({});
    localStorage.removeItem('soljakten_favorites');
  };

  const handleMarkerClick = async (place: Place) => {
    setSelectedPlace(place);
    setActiveImageIndex(0);
    setAiSuggestion(null);
    setAiCategoryUsed("");
    setAiTip(null); // Reset tip
    setLoadingExtras(true);
    setWeather(null);
    setEvents([]);
    setGoogleData(null);

    const googlePromise = (async () => {
      try {
        if (hasValidKey && navigator.onLine) {
          let queryTerm = `${place.name} ${place.type}`;
          if (place.name.includes('(Namn saknas)')) {
            queryTerm = place.type;
          }

          const _googleRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': API_KEY,
              'X-Goog-FieldMask': 'places.id,places.displayName,places.photos,places.rating,places.userRatingCount'
            },
            body: JSON.stringify({
              textQuery: queryTerm,
              locationBias: {
                circle: {
                  center: { latitude: parseFloat(place.lat as any), longitude: parseFloat(place.lon as any) },
                  radius: 1000.0
                }
              }
            })
          });
          const data = await _googleRes.json();
          if (data && Array.isArray(data.places) && data.places.length > 0) {
            const gPlace = data.places[0];
            const urls: string[] = [];
            if (Array.isArray(gPlace.photos)) {
              gPlace.photos.slice(0, 10).forEach((photo: any) => {
                urls.push(`https://places.googleapis.com/v1/${photo.name}/media?maxHeightPx=800&maxWidthPx=800&key=${API_KEY}`);
              });
            }
            setGoogleData({
              rating: gPlace.rating,
              userRatingCount: gPlace.userRatingCount,
              image_urls: urls.length > 0 ? urls : undefined,
              realName: gPlace.displayName?.text
            });
          }
        }
      } catch (e) {
        console.error("Google maps fetch error:", e);
        setApiErrors(prev => [...prev, "Bilder och betyg (Google) kunde inte laddas."]);
      }
    })();

    const weatherPromise = (async () => {
      try {
        if (navigator.onLine) {
          // Include daily forecast for 4 days (today + 3 days)
          const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode,sunrise,sunset&timezone=auto&forecast_days=4`);
          const weatherData = await weatherRes.json();
          if (weatherData && weatherData.current_weather && weatherData.daily) {
            setWeather({
              temp: weatherData.current_weather.temperature,
              wind: weatherData.current_weather.windspeed,
              daily: weatherData.daily
            });
          }
        }
      } catch (e) {
        console.error(e);
        setApiErrors(prev => [...prev, "Väderdata kunde inte laddas."]);
      }
    })();

    const eventsPromise = (async () => {
      try {
        if (navigator.onLine) {
          const eventRes = await fetch(`/php/event_lookup.php?lat=${place.lat}&lon=${place.lon}`);
          const eventData = await eventRes.json();
          setEvents(Array.isArray(eventData) ? eventData : []);
        }
      } catch (e) {
        console.error(e);
        setApiErrors(prev => [...prev, "Evenemang kunde inte laddas."]);
      }
    })();

    await Promise.allSettled([googlePromise, weatherPromise, eventsPromise]);
    setLoadingExtras(false);
  };

  const updateFavDetail = (placeId: number, notes: string, tags: string[]) => {
    setFavoriteDetails(prev => {
      const next = {
        ...prev,
        [placeId]: { placeId, notes, tags }
      };
      localStorage.setItem('soljakten_favorite_details', JSON.stringify(next));
      return next;
    });
    if (user) {
      fetch('/php/auth/favorites.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, placeId, notes, tags })
      });
    }
  };
  const safeParseImageUrls = (val: any) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    try {
      const parsed = typeof val === 'string' ? JSON.parse(val) : val;
      return Array.isArray(parsed) ? parsed : (typeof val === 'string' ? [val] : []);
    } catch {
      return typeof val === 'string' ? [val] : [];
    }
  };
  
  const toggleFavorite = (id: number) => {
    setFavorites(prev => {
      const next = prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id];
      localStorage.setItem('soljakten_favorites', JSON.stringify(next));
      if (user) {
        // Sync to server background
        fetch('/php/auth/favorites.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, favorites: next })
        });
      }
      return next;
    });
  };

  const saveAiRoute = async () => {
    if (!user || !aiSuggestion) {
      setApiErrors(prev => [...prev, "Du måste vara inloggad för att spara en rutt."]);
      setShowAuthModal(true);
      return;
    }
    try {
      const res = await fetch('/php/auth/routes.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          title: aiSuggestion.destination,
          holidayType: aiCategoryUsed,
          routeData: aiSuggestion
        })
      });
      if (res.ok) {
        setApiErrors(prev => [...prev, "SUCCESS: Rutten sparades i Mina Sidor!"]);
        loadSavedRoutes();
      }
    } catch (e) {
      setApiErrors(prev => [...prev, "Kunde inte spara rutten."]);
    }
  };

  const loadSavedRoutes = async () => {
    if (!user) return;
    try {
      const res = await fetch(`/php/auth/routes.php?userId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setSavedRoutes(data);
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (user) {
      loadSavedRoutes();
    }
  }, [user]);

  const getPlaceAiTip = async () => {
    if (!selectedPlace) return;
    setLoadingAiTip(true);
    try {
      const tip = await getAiTip(selectedPlace.name, selectedPlace.type, selectedPlace.description);
      setAiTip(tip);
    } catch (err) {
      console.error(err);
      setApiErrors(prev => [...prev, "Kunde inte hämta unikt AI-tips."]);
    } finally {
      setLoadingAiTip(false);
    }
  };

  const clearFilters = () => {
    setFilterPets(false);
    setFilterElectricity(false);
    setFilterWater(false);
    setFilterShower(false);
    setFilterWifi(false);
    setFilterLatrine(false);
    setFilterGrill(false);
    setFilterPlayground(false);
    setFilterAccess(false);
    setFilterTypes([]);
    setSearchQuery("");
    setShowFavoritesOnly(false);
  };

  const filteredPlaces = useMemo(() => {
    return places.filter(p => {
      const lat = parseFloat(p.lat as any);
      const lon = parseFloat(p.lon as any);
      if (isNaN(lat) || isNaN(lon)) return false;

      const query = searchQuery.toLowerCase();
      const matchesSearch = searchQuery.length > 0 ? (
        (p.name || '').toLowerCase().includes(query) || 
        (p.type || '').toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query)
      ) : true;
      const matchesPets = filterPets ? p.pets_allowed === 1 : true;
      const matchesElec = filterElectricity ? p.has_electricity === 1 : true;
      const matchesWater = filterWater ? p.has_water === 1 : true;
      const matchesShower = filterShower ? p.has_shower === 1 : true;
      const matchesWifi = filterWifi ? p.has_wifi === 1 : true;
      const matchesLatrine = filterLatrine ? p.has_latrine === 1 : true;
      const matchesGrill = filterGrill ? p.has_grill === 1 : true;
      const matchesPlayground = filterPlayground ? p.has_playground === 1 : true;
      const matchesAccess = filterAccess ? p.is_accessible === 1 : true;
      const matchesType = filterTypes.length > 0 ? filterTypes.includes(p.type) : true;
      const matchesFav = showFavoritesOnly ? favorites.includes(p.id) : true;
      
      return matchesSearch && matchesPets && matchesElec && matchesWater && matchesShower && matchesWifi && 
             matchesLatrine && matchesGrill && matchesPlayground && matchesAccess && 
             matchesType && matchesFav;
    });
  }, [places, searchQuery, filterPets, filterElectricity, filterWater, filterShower, filterWifi, filterLatrine, filterGrill, filterPlayground, filterAccess, filterTypes, showFavoritesOnly, favorites]);

  const toggleType = (type: string) => {
    setFilterTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleAiPlan = async (specificCategory?: string) => {
    setIsPlanning(true);
    setSelectedPlace(null);
    const categoryToUse = specificCategory || (filterTypes.length > 0 ? filterTypes[0] : "Camping");
    setAiCategoryUsed(categoryToUse);
    
    try {
      let start = "Stockholm";
      if (aiStartLocation.trim()) {
        start = aiStartLocation.trim();
      } else if (userLocation) {
        start = `${userLocation[0]}, ${userLocation[1]}`;
      }
      
      const preferences = [
        `Semester-typ: ${aiHolidayType}`,
        filterPets ? "husdjursvänligt" : "",
        filterElectricity ? "elanslutning" : "",
        filterWater ? "dricksvatten" : "",
        filterShower ? "duschmöjligheter" : "",
        filterWifi ? "wifi-tillgång" : "",
        "vackra vyer",
        "max solchanser"
      ].filter(Boolean).join(", ");
      
      const suggestion = await getRouteSuggestion(start, preferences, categoryToUse);
      setAiSuggestion(suggestion);
      // Clear filters so the map can focus on the route result if needed
      setFilterTypes([]);
    } catch (err) {
      console.error(err);
      setApiErrors(prev => [...prev, "Kunde inte hämta rutten från AI."]);
    } finally {
      setIsPlanning(false);
    }
  };

  return (
    <div className={`h-screen w-full flex flex-col overflow-hidden ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-900'} font-sans`}>
      {/* Main UI Area */}
      <main className="flex-1 relative overflow-hidden">
        {/* No Results Indicator */}
        <AnimatePresence>
          {filteredPlaces.length === 0 && (filterTypes.length > 0 || searchQuery.length > 0 || showFavoritesOnly) && !selectedPlace && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[1000] ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-100 text-slate-900'} rounded-[32px] p-10 shadow-2xl flex flex-col items-center text-center max-w-xs border`}
            >
               <div className={`w-16 h-16 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'} rounded-full flex items-center justify-center mb-4`}>
                  <Search className={`w-8 h-8 ${isDarkMode ? 'text-slate-500' : 'text-slate-300'}`} />
               </div>
               <h3 className={`text-xl font-black ${isDarkMode ? 'text-slate-100' : 'text-slate-800'} uppercase tracking-tight mb-2`}>Inga träffar</h3>
               <p className={`text-sm font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} leading-relaxed`}>Vi hittade tyvärr inga platser som matchar din sökning eller dina filter.</p>
               <button 
                onClick={() => {
                  setSearchQuery("");
                  setFilterTypes([]);
                  setFilterPets(false);
                  setFilterElectricity(false);
                  setFilterWater(false);
                  setFilterShower(false);
                  setFilterWifi(false);
                  setShowFavoritesOnly(false);
                }}
                className={`mt-6 text-[10px] font-black uppercase tracking-widest text-sun-orange hover:underline px-6 py-3 ${isDarkMode ? 'bg-sun-orange/10' : 'bg-sun-orange/5'} rounded-2xl transition-all`}
               >
                 Nollställ filter
               </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Offline & API Errors Notification Area */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[2000] flex flex-col gap-2 w-full max-w-sm px-4 pointer-events-none">
           {isOffline && (
             <div className="bg-red-500 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-center gap-3 w-full animate-in fade-in slide-in-from-top-4 pointer-events-auto">
               <Wifi className="w-5 h-5 animate-pulse" />
               <span className="text-xs font-black uppercase tracking-widest">Du är offline</span>
             </div>
           )}
           {apiErrors.length > 0 && (
             <div className={`${apiErrors[0].startsWith('SUCCESS:') ? 'bg-emerald-500' : (apiErrors[0].startsWith('INFO:') ? 'bg-sky-500' : 'bg-rose-500')} text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 w-full animate-in fade-in slide-in-from-top-4 pointer-events-auto`}>
               <span className="text-xs font-bold leading-tight flex items-center gap-2">
                 <span className="w-2 h-2 bg-white rounded-full animate-ping shrink-0" /> {apiErrors[0].replace('SUCCESS: ', '').replace('INFO: ', '')}
               </span>
               <button onClick={() => setApiErrors([])} className="p-1 hover:bg-white/20 rounded-full transition-colors shrink-0">
                 <X className="w-4 h-4" />
               </button>
             </div>
           )}
        </div>

        {/* Unified Search & Brand Header */}
        <div className="absolute top-20 sm:top-16 md:top-4 left-4 right-4 md:left-4 z-[1002] flex flex-col md:flex-row gap-3 pointer-events-none md:max-w-md">
           <div className="flex flex-col gap-2 pointer-events-auto w-full">
              <div className="flex items-center gap-2">
                 <div className="flex-1 relative group w-full">
                     <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-3">
                        <Sun className="w-5 h-5 text-sun-orange fill-sun-yellow" />
                        <div className={`w-[1px] h-4 ${isDarkMode ? 'bg-slate-700' : 'bg-slate-200'} hidden sm:block`} />
                     </div>
                     <datalist id="place-options">
                       {places.map(p => (
                         <option key={p.id} value={p.name} />
                       ))}
                     </datalist>
                     <input 
                       type="text" 
                       list="place-options"
                       placeholder="Vart bär det av?" 
                       className={`w-full ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-900'} rounded-[28px] py-4.5 pl-14 pr-12 text-sm font-bold shadow-2xl focus:ring-4 focus:ring-sun-orange/10 outline-none transition-all group-hover:border-sun-orange/20`}
                       value={searchQuery}
                       onChange={(e) => setSearchQuery(e.target.value)}
                     />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery("")}
                      className={`absolute right-4 top-1/2 -translate-y-1/2 p-2 ${isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'} rounded-full transition-colors`}
                    >
                      <X className="w-4 h-4 text-slate-400" />
                    </button>
                  )}
              </div>

              <button 
                onClick={() => setShowAuthModal(true)}
                className={`p-4.5 rounded-[24px] ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'} shadow-2xl transition-all pointer-events-auto active:scale-95 text-slate-600 relative`}
              >
                  {user ? <User className="w-5 h-5 text-sun-orange" /> : <User className="w-5 h-5" />}
                  {isOffline && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-pulse" title="Offline läge" />
                  )}
              </button>

              <button 
                onClick={() => setIsDarkMode(prev => !prev)}
                className={`p-4.5 rounded-[24px] shadow-2xl transition-all pointer-events-auto active:scale-95 text-slate-600 relative ${
                  isDarkMode 
                    ? 'bg-slate-900 border-slate-700 text-amber-400 hover:bg-slate-800' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                }`}
                title={isDarkMode ? "Dagläge" : "Nattläge"}
              >
                  {isDarkMode ? <Moon className="w-5 h-5 fill-amber-300 text-amber-300" /> : <Moon className="w-5 h-5" />}
              </button>

              <button 
                onClick={() => setShowFilters(true)}
                className={`p-4.5 rounded-[24px] shadow-2xl transition-all relative pointer-events-auto active:scale-95 ${
                  (filterPets || filterElectricity || filterWater || filterShower || filterWifi || filterAccess || filterTypes.length > 0 || searchQuery || showFavoritesOnly) 
                  ? 'bg-sky-600 border-sky-600 text-white shadow-sky-600/30' 
                  : isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                  <Settings2 className="w-5 h-5" />
                  {(filterPets || filterElectricity || filterWater || filterShower || filterWifi || filterAccess || filterTypes.length > 0 || searchQuery || showFavoritesOnly) && (
                    <span className={`absolute -top-1 -right-1 w-4 h-4 bg-sun-orange rounded-full border-2 ${isDarkMode ? 'border-slate-900' : 'border-white'}`} />
                  )}
              </button>
           </div>
        </div>
        </div>

        {/* Map Container */}
        <MapContainer 
          center={[62.0, 15.0]} 
          zoom={5} 
          className="h-full w-full z-[0]"
          zoomControl={false}
        >
          <TileLayer
            key={`tile-layer-${isDarkMode}`}
            attribution={isDarkMode ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>' : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}
            url={isDarkMode ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"}
          />
          
          <MarkerClusterGroup
            key={`cluster-${Object.keys(placesWeather).length}`}
            chunkedLoading
            maxClusterRadius={40}
            animate={true}
            disableClusteringAtZoom={13}
            iconCreateFunction={(cluster: any) => {
              const markers = cluster.getAllChildMarkers();
              const count = cluster.getChildCount();
              let temp = null;
              let code = null;
              for (const m of markers) {
                 if (m.options.weatherInfo) {
                    temp = m.options.weatherInfo.temp;
                    code = m.options.weatherInfo.code;
                    break;
                 }
              }

              if (temp !== null && code !== null) {
                  const weatherInfo = getWeatherInfo(code);
                  return L.divIcon({
                    html: `
                      <div style="
                        background-color: white;
                        padding: 3px 8px 3px 3px;
                        border-radius: 16px;
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        border: 2px solid #0ea5e9;
                        box-shadow: 0 4px 8px rgba(0,0,0,0.2);
                        color: #0ea5e9;
                        font-weight: 900;
                        font-size: 13px;
                        font-family: inherit;
                      ">
                        <div style="width: 22px; height: 22px; border-radius: 11px; background-color: ${weatherInfo.bg}; color: ${weatherInfo.color}; display:flex; align-items:center; justify-content:center;">
                           ${weatherInfo.svg}
                        </div>
                        <span>${temp}°</span>
                        <div style="background: rgba(14, 165, 233, 0.1); border-radius: 10px; padding: 2px 6px; font-size: 10px; margin-left: 2px;">
                          ${count}
                        </div>
                      </div>
                    `,
                    className: 'weather-cluster',
                    iconSize: L.point(76, 32, true),
                    iconAnchor: L.point(38, 16, true),
                  });
              }

              return L.divIcon({
                html: `<div style="background-color: #0ea5e9; color: white; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; border: 2px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.2);"><span>${count}</span></div>`,
                className: 'custom-cluster',
                iconSize: L.point(40, 40, true),
              });
            }}
          >
            {filteredPlaces
              .filter(place => {
                 const lat = parseFloat(place.lat as any);
                 const lon = parseFloat(place.lon as any);
                 return !isNaN(lat) && !isNaN(lon);
              })
              .map(place => {
                const lat = parseFloat(place.lat as any);
                const lon = parseFloat(place.lon as any);
                const placeWeather = placesWeather[place.id];
                return (
                   <Marker 
                     key={place.id} 
                     position={[lat, lon]}
                     icon={createMarkerIcon(place.type, placeWeather, selectedPlace?.id === place.id, isDarkMode)}
                     zIndexOffset={selectedPlace?.id === place.id ? 1000 : 0}
                     // @ts-ignore
                     weatherInfo={placeWeather}
                     eventHandlers={{
                       click: () => handleMarkerClick(place)
                     }}
                   >
                     <Popup closeButton={false} className="custom-popup min-w-[220px]">
                       <div className="flex flex-col gap-2 p-1">
                         <div className="flex justify-between items-start">
                           <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{place.type}</span>
                           {favorites.includes(place.id) && <Heart className="w-4 h-4 text-pink-500 fill-current" />}
                         </div>
                         <div className="flex items-center gap-3">
                           <img 
                             src={place.image_url || CATEGORY_STYLES[place.type]?.fallback || CATEGORY_STYLES['Annat'].fallback} 
                             onError={(e) => {
                                const fallback = CATEGORY_STYLES[place.type]?.fallback || CATEGORY_STYLES['Annat'].fallback;
                                if (e.currentTarget.src !== window.location.origin + fallback) {
                                  e.currentTarget.src = fallback;
                                }
                             }}
                             className="w-16 h-16 rounded-xl object-cover shrink-0" 
                             alt="" 
                           />
                           <div>
                             <h3 className="font-black text-sm text-sky-900 tracking-tight leading-tight">{place.name.replace(' (Namn saknas)', '') || place.type}</h3>
                             <div className="flex flex-wrap gap-1 mt-1">
                               {place.has_electricity === 1 && <Zap className="w-3 h-3 text-sky-500" />}
                               {place.has_water === 1 && <Droplets className="w-3 h-3 text-blue-400" />}
                               {place.has_shower === 1 && <ShowerHead className="w-3 h-3 text-blue-500" />}
                               {place.has_wifi === 1 && <Wifi className="w-3 h-3 text-indigo-400" />}
                               {place.has_latrine === 1 && <Trash2 className="w-3 h-3 text-slate-400" />}
                               {place.has_grill === 1 && <Flame className="w-3 h-3 text-orange-500" />}
                               {place.has_playground === 1 && <Gamepad2 className="w-3 h-3 text-pink-400" />}
                               {place.pets_allowed === 1 && <span className="text-[10px] ml-1">🦮</span>}
                             </div>
                           </div>
                         </div>
                         <div className="flex gap-2 text-[10px] mt-1 font-bold">
                           {place.phone && <a href={`tel:${place.phone}`} className="text-sun-orange bg-sun-orange/10 px-2 py-1 rounded">📞 Ring</a>}
                           {place.website && <a href={place.website} target="_blank" rel="noreferrer" className="text-sun-orange bg-sun-orange/10 px-2 py-1 rounded">🌐 Besök</a>}
                         </div>
                         <div className="text-[10px] text-slate-500 mt-1 border-t border-slate-100 pt-2 font-medium">
                           ⛅ Klicka på markören för att visa detaljer
                         </div>
                       </div>
                     </Popup>
                   </Marker>
                )
            })}
          </MarkerClusterGroup>

          {userLocation && (
            <Marker 
              position={userLocation}
              icon={createUserIcon()}
              ref={(r) => { if (r) r.openPopup(); }}
            >
              <Popup autoPan={false}>
                 <div className="font-black text-slate-800 tracking-tight text-center">
                    Du är här
                 </div>
              </Popup>
            </Marker>
          )}

          {routeCoords && routeCoords.length > 1 && (
            <>
              {/* Underlay route shadow / base line (to keep it continuous) */}
              <Polyline 
                key={`base-route-${routeCoords.length}-${aiSuggestion?.destination}`}
                positions={routeCoords}
                pathOptions={{
                  color: isDarkMode ? "#334155" : "#cbd5e1",
                  weight: 4,
                  opacity: 0.6,
                }}
              />
              
              {/* Segmented highlighting based on Open-Meteo weather codes */}
              {routeCoords.slice(0, -1).map((coord, i) => {
                const nextCoord = routeCoords[i + 1];
                const startCode = routeWeatherCodes[i] ?? 0;
                const endCode = routeWeatherCodes[i + 1] ?? 0;
                
                // Sunny if weather code represents clear or mostly clear (WMO codes <= 2)
                const isSunny = startCode <= 2 || endCode <= 2;
                const segmentColor = isSunny ? "#facc15" : "#f97316"; // Bright sun-yellow or active route-orange
                
                const segmentGlowClass = isSunny ? "animated-polyline-sunny-glow" : "animated-polyline-glow";
                const segmentLineClass = isSunny ? "animated-polyline-sunny-pulse" : "animated-polyline";

                return (
                  <React.Fragment key={`seg-${i}-${isSunny}-${aiSuggestion?.destination}`}>
                    {/* Glowing outer layer */}
                    <Polyline
                      positions={[coord, nextCoord]}
                      pathOptions={{
                        color: segmentColor,
                        weight: isSunny ? 12 : 8,
                        opacity: isSunny ? 0.65 : 0.4,
                        className: segmentGlowClass
                      }}
                    />
                    {/* Inner sharp route layer */}
                    <Polyline
                      positions={[coord, nextCoord]}
                      pathOptions={{
                        color: segmentColor,
                        weight: isSunny ? 5.5 : 4,
                        opacity: isSunny ? 1.0 : 0.9,
                        className: segmentLineClass
                      }}
                    />
                  </React.Fragment>
                );
              })}
              
              {/* Auto pan viewport bounds */}
              <FitRouteBounds coords={routeCoords} />
            </>
          )}

          <GpsControl onLocate={(lat, lon) => setUserLocation([lat, lon])} hasOpenPanel={!!selectedPlace || !!aiSuggestion} />
          <MapZoomControls hasOpenPanel={!!selectedPlace || !!aiSuggestion} />
          <FlyToMarker place={selectedPlace} />
          
          {/* Result Count Badge */}
          <div className="absolute bottom-6 left-6 z-[1000] pointer-events-none">
            <motion.div 
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               className={`backdrop-blur-xl px-5 py-3 rounded-3xl shadow-xl flex items-center gap-3 pointer-events-auto ${isDarkMode ? 'bg-slate-900/90 border border-slate-800 text-slate-300' : 'bg-white/90 border border-slate-100 text-slate-500'}`}
            >
              <div className="w-2 h-2 rounded-full bg-sun-orange animate-pulse" />
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                 {filteredPlaces.length} Platser på kartan
              </p>
            </motion.div>
          </div>
        </MapContainer>




        {/* AI Suggestion Panel */}
        <AnimatePresence>
          {aiSuggestion && (
            <motion.div 
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              className={`absolute bottom-0 left-0 right-0 h-[85vh] lg:h-auto lg:top-4 lg:bottom-4 lg:left-4 lg:right-auto lg:w-[400px] lg:rounded-[40px] ${isDarkMode ? 'bg-slate-900 border border-slate-800 text-slate-100' : 'bg-white'} z-[2000] rounded-t-[40px] shadow-[0_20px_60px_rgba(0,0,0,0.3)] overflow-y-auto`}
            >
              {/* AI Content... (Same as before but styled cleaner) */}
              <div className="sticky top-0 bg-gradient-to-br from-sky-600 to-indigo-600 p-8 text-white z-10 shadow-xl overflow-hidden pb-12">
                <div className="absolute -top-10 -right-10 w-64 h-64 bg-sun-orange/20 rounded-full blur-[100px]"></div>
                <div className="flex items-center justify-between mb-8 relative z-10">
                  <div className="flex items-center gap-2">
                     <Zap className="w-5 h-5 text-sun-yellow fill-sun-yellow" />
                     <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/60">Solrutt: {aiCategoryUsed}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={saveAiRoute} className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all">Spara</button>
                    <button onClick={() => setAiSuggestion(null)} className="p-3 hover:bg-white/10 rounded-2xl transition-all">
                      <X className="w-6 h-6" />
                    </button>
                  </div>
                </div>
                <h2 className="font-black text-4xl mb-4 tracking-tighter leading-[0.9] relative z-10 italic uppercase">{aiSuggestion.destination}</h2>
                <div className="inline-flex items-center gap-3 px-5 py-3 bg-white/10 rounded-3xl backdrop-blur-xl relative z-10 border border-white/10">
                  <Sun className="w-7 h-7 text-sun-yellow animate-spin-slow" />
                  <span className="text-2xl font-black italic tracking-tighter uppercase">Sol-index {aiSuggestion.sunScore}/10</span>
                </div>
              </div>
              
              <div className="p-8 space-y-12">
                <section className={`${isDarkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-100'} p-6 rounded-[32px] border`}>
                  <p className={`leading-relaxed text-lg font-bold italic opacity-90 ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    "{aiSuggestion.reason}"
                  </p>
                </section>
                <section>
                  <h3 className="text-[10px] uppercase font-black text-slate-400 mb-6 tracking-[0.4em] flex items-center gap-3">
                    <TrendingUp className="w-4 h-4" /> Solprognos rutt
                  </h3>
                  <div className={`h-48 w-full ${isDarkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-100'} p-4 rounded-[32px] border`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={[
                        { name: 'Start', prob: 40 },
                        { name: 'Stopp 1', prob: 65 },
                        { name: 'Stopp 2', prob: 85 },
                        { name: 'Stopp 3', prob: 95 },
                        { name: 'Mål', prob: 100 },
                      ]}>
                        <defs>
                          <linearGradient id="colorProb" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <Tooltip 
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', fontSize: '10px', fontWeight: 'bold' }}
                        />
                        <Area type="monotone" dataKey="prob" stroke="#f97316" strokeWidth={4} fillOpacity={1} fill="url(#colorProb)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section>
                  <h3 className="text-[10px] uppercase font-black text-slate-400 mb-8 tracking-[0.4em] flex items-center gap-3">
                    <Navigation className="w-4 h-4" />
                    Stopp längs vägen genom Sverige
                  </h3>
                  <div className="space-y-12 relative px-2">
                    {[
                      { name: 'Norrland / Norra Sverige', icon: '❄️', places: aiSuggestion.placesAlongWay?.slice?.(0, 2) || [] },
                      { name: 'Svealand / Mellersta Sverige', icon: '🌲', places: aiSuggestion.placesAlongWay?.slice?.(2, 4) || [] },
                      { name: 'Götaland / Södra Sverige', icon: '🏖️', places: aiSuggestion.placesAlongWay?.slice?.(4) || [] }
                    ].filter(zone => zone.places.length > 0).map((zone, zi) => (
                      <div key={zi} className="relative">
                        <div className="flex items-center gap-4 mb-6">
                           <div className={`w-10 h-10 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-100'} rounded-2xl flex items-center justify-center text-xl shadow-inner border`}>
                             {zone.icon}
                           </div>
                           <h4 className={`text-sm font-black ${isDarkMode ? 'text-slate-100' : 'text-slate-800'} uppercase tracking-widest`}>{zone.name}</h4>
                        </div>
                        <div className="space-y-6 pl-14 relative">
                          <div className={`absolute left-[19px] top-0 bottom-4 w-[2px] ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'} border-l border-dashed`}></div>
                          {zone.places.map((place, pi) => (
                            <div key={pi} className="flex items-center gap-6 group relative">
                              <div className={`absolute -left-[14px] w-2 h-2 rounded-full bg-sun-orange ring-4 ${isDarkMode ? 'ring-slate-900' : 'ring-white'} z-10 shadow-sm transition-transform group-hover:scale-150`}></div>
                              <span className={`text-lg font-black ${isDarkMode ? 'text-slate-300 group-hover:text-amber-400' : 'text-slate-700 group-hover:text-sun-orange'} tracking-tight transition-colors cursor-default leading-tight`}>{place}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                <button onClick={() => setAiSuggestion(null)} className="w-full bg-sun-orange hover:bg-orange-600 text-white py-6 rounded-3xl font-black text-sm uppercase tracking-widest shadow-2xl shadow-orange-500/20 active:scale-95 transition-all">
                  Visa alla destinationer
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Place Detail Panel (The "Rich Info" Card) */}
        <AnimatePresence>
          {selectedPlace && (
            <motion.div 
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              className={`absolute bottom-0 left-0 right-0 h-[90vh] lg:h-auto lg:top-4 lg:bottom-4 lg:right-4 lg:left-auto lg:w-[450px] lg:rounded-[40px] ${isDarkMode ? 'bg-slate-900 border border-slate-800 text-slate-100' : 'bg-white text-slate-900'} z-[2000] rounded-t-[40px] shadow-[0_20px_60px_rgba(0,0,0,0.3)] overflow-y-auto`}
            >
              <div className={`sticky top-0 ${isDarkMode ? 'bg-slate-900/95 border-b border-slate-800' : 'bg-white/95 border-b border-slate-100'} backdrop-blur-xl p-8 flex items-center justify-between z-10`}>
                 <div>
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">{selectedPlace.type}</span>
                    <h2 className={`font-black text-3xl tracking-tighter ${isDarkMode ? 'text-sky-300' : 'text-sky-900'} leading-none italic uppercase mb-3 text-balance`}>
                      {googleData?.realName || selectedPlace.name.replace(' (Namn saknas)', '') || selectedPlace.type}
                    </h2>
                 </div>
                <button onClick={() => setSelectedPlace(null)} className={`p-3 ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-50 hover:bg-slate-100'} rounded-2xl transition-all`}>
                  <X className={`w-6 h-6 ${isDarkMode ? 'text-slate-300' : 'text-slate-400'}`} />
                </button>
              </div>

                <div className="relative h-[350px] sm:h-[450px] overflow-hidden group cursor-pointer" onClick={() => setShowFullscreenImage(true)}>
                  <AnimatePresence mode="wait">
                    <motion.img 
                      key={activeImageIndex}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      src={(() => {
                        const urls = googleData?.image_urls || safeParseImageUrls(selectedPlace.image_urls);
                        return urls[activeImageIndex] || selectedPlace.image_url || CATEGORY_STYLES[selectedPlace.type]?.fallback || CATEGORY_STYLES['Annat'].fallback;
                      })()} 
                      onError={(e) => {
                         const fallback = CATEGORY_STYLES[selectedPlace.type]?.fallback || CATEGORY_STYLES['Annat'].fallback;
                         if (e.currentTarget.src !== window.location.origin + fallback) {
                           e.currentTarget.src = fallback;
                         }
                      }}
                      alt={selectedPlace.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out" 
                      referrerPolicy="no-referrer" 
                    />
                  </AnimatePresence>
                  
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />

                  {/* Carousel Controls */}
                  {(() => {
                    const urls = googleData?.image_urls || safeParseImageUrls(selectedPlace.image_urls);
                    if (urls.length > 1) {
                      return (
                        <>
                          <div className="absolute bottom-6 right-6 flex gap-2 z-10">
                             {urls.map((_: any, i: number) => (
                               <button 
                                 key={i} 
                                 onClick={(e) => { e.stopPropagation(); setActiveImageIndex(i); }}
                                 className={`w-2.5 h-2.5 rounded-full border border-white/50 transition-all ${activeImageIndex === i ? 'bg-white scale-125' : 'bg-white/20'}`}
                               />
                             ))}
                          </div>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveImageIndex(prev => (prev > 0 ? prev - 1 : urls.length - 1)); }}
                            className="absolute left-4 top-1/2 -translate-y-1/2 p-4 bg-black/20 text-white rounded-full backdrop-blur-md hover:bg-black/40 transition-all"
                          >
                             <Compass className="w-5 h-5 -rotate-90" />
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveImageIndex(prev => (prev < urls.length - 1 ? prev + 1 : 0)); }}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-4 bg-black/20 text-white rounded-full backdrop-blur-md hover:bg-black/40 transition-all"
                          >
                             <Compass className="w-5 h-5 rotate-90" />
                          </button>
                        </>
                      );
                    }
                    return null;
                  })()}
                <button 
                  onClick={(e) => { e.stopPropagation(); setPlaceToConfirmFavorite(selectedPlace.id); }}
                  className={`absolute top-6 left-6 p-4 backdrop-blur-xl rounded-full transition-all shadow-2xl active:scale-90 ${favorites.includes(selectedPlace.id) ? 'bg-pink-500 text-white' : 'bg-white/20 text-white hover:bg-white/40'}`}
                >
                   <Heart className={`w-6 h-6 ${favorites.includes(selectedPlace.id) ? 'fill-current' : ''}`} />
                </button>
                <div className="absolute bottom-6 left-6 flex gap-2">
                   {selectedPlace.pets_allowed === 1 && (
                      <span className="bg-emerald-500/90 backdrop-blur-md text-white px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1 shadow-lg">
                        <PawPrint className="w-3 h-3" /> Husdjur OK
                      </span>
                   )}
                </div>
              </div>

              {/* Thumbnails */}
              {(() => {
                const urls = googleData?.image_urls || safeParseImageUrls(selectedPlace.image_urls);
                if (urls.length > 1) {
                  return (
                    <div className="px-8 mt-4 flex gap-3 overflow-x-auto pb-4 scrollbar-hide shrink-0">
                      {urls.map((url: string, i: number) => (
                        <button
                          key={i}
                          onClick={() => setActiveImageIndex(i)}
                          className={`relative flex-none w-20 h-20 rounded-2xl overflow-hidden transition-all border-2 ${activeImageIndex === i ? 'border-sky-500 shadow-xl transform -translate-y-1' : 'border-transparent opacity-60 hover:opacity-100 hover:shadow-md'}`}
                        >
                          <img src={url} onError={(e) => {
                             const fallback = CATEGORY_STYLES[selectedPlace.type]?.fallback || CATEGORY_STYLES['Annat'].fallback;
                             if (e.currentTarget.src !== window.location.origin + fallback) {
                               e.currentTarget.src = fallback;
                             }
                          }} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </button>
                      ))}
                    </div>
                  );
                }
                return null;
              })()}

              <div className="p-8 pt-4 pb-32 space-y-12">
                {/* Google Stats & Weather */}
                <div className="flex gap-3 mb-10 overflow-x-auto no-scrollbar pb-2">
                  {loadingExtras ? (
                    <div className={`flex-[0_0_auto] min-w-[120px] ${isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-100'} p-6 rounded-[32px] border flex flex-col items-center animate-pulse`}>
                      <div className="w-6 h-6 bg-slate-200 dark:bg-slate-700 rounded-full mb-2" />
                      <div className="w-16 h-8 bg-slate-200 dark:bg-slate-700 rounded-full mt-1" />
                    </div>
                  ) : googleData?.rating ? (
                    <div className={`flex-[0_0_auto] min-w-[120px] bg-gradient-to-br ${isDarkMode ? 'from-amber-950/40 to-yellow-900/10 border-amber-800/50 text-amber-300' : 'from-yellow-50 to-amber-100 border-amber-200 text-amber-600'} p-6 rounded-[32px] border flex flex-col items-center`}>
                      <Star className="w-6 h-6 text-amber-500 fill-amber-500 mb-2" />
                      <span className={`text-3xl font-black tracking-tighter ${isDarkMode ? 'text-amber-400' : 'text-amber-600'}`}>{googleData.rating.toFixed(1)}</span>
                      <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-1">{googleData.userRatingCount || 0} Omdömen</span>
                    </div>
                  ) : null}
                  
                  {loadingExtras ? (
                    <>
                      <div className={`flex-[0_0_auto] min-w-[120px] ${isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-100'} p-6 rounded-[32px] border flex flex-col items-center animate-pulse`}>
                        <div className="w-6 h-6 bg-slate-200 dark:bg-slate-700 rounded-full mb-2" />
                        <div className="w-16 h-8 bg-slate-200 dark:bg-slate-700 rounded-full mt-1" />
                      </div>
                      <div className={`flex-[0_0_auto] min-w-[120px] ${isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-100'} p-6 rounded-[32px] border flex flex-col items-center animate-pulse`}>
                        <div className="w-6 h-6 bg-slate-200 dark:bg-slate-700 rounded-full mb-2" />
                        <div className="w-16 h-8 bg-slate-200 dark:bg-slate-700 rounded-full mt-1" />
                      </div>
                    </>
                  ) : weather ? (
                    <>
                      {/* Current Weather */}
                      <div className={`flex-[0_0_auto] min-w-[120px] bg-gradient-to-br ${isDarkMode ? 'from-amber-950/40 to-orange-950/10 border-amber-900/80' : 'from-sun-yellow/40 to-sun-orange/20 border-sun-yellow/30'} p-6 rounded-[32px] border flex flex-col items-center`}>
                        <Sun className="w-6 h-6 text-sun-orange mb-2 animate-pulse" />
                        <span className={`text-3xl font-black ${isDarkMode ? 'text-slate-100' : 'text-slate-900'} tracking-tighter`}>{Math.round(weather.temp)}°<small className="text-lg">C</small></span>
                        <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-1">Nuvarande</span>
                      </div>
                      <div className={`flex-[0_0_auto] min-w-[120px] ${isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-100'} p-6 rounded-[32px] border flex flex-col items-center`}>
                        <Wind className="w-6 h-6 text-sky-400 mb-2" />
                        <span className={`text-3xl font-black ${isDarkMode ? 'text-slate-100' : 'text-slate-900'} tracking-tighter`}>{weather.wind} <small className="text-sm font-bold text-slate-400">km/h</small></span>
                        <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-1">Vindstyrka</span>
                      </div>
                      
                      {/* 3 Day Forecast */}
                      {weather.daily?.time?.slice(0, 4).map((time: string, idx: number) => {
                        if (idx === 0) return null; // skip today
                        const date = new Date(time);
                        const dayName = date.toLocaleDateString('sv-SE', { weekday: 'short' });
                        const weatherInfo = getWeatherInfo(weather.daily?.weathercode?.[idx] || 0);
                        
                        return (
                           <div key={time} className={`flex-[0_0_auto] min-w-[120px] ${isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-100'} p-6 rounded-[32px] border flex flex-col items-center`}>
                             <div className="w-8 h-8 rounded-full mb-2 flex items-center justify-center font-bold" style={{ backgroundColor: weatherInfo.bg, color: weatherInfo.color }} dangerouslySetInnerHTML={{ __html: weatherInfo.svg }} />
                             <span className={`text-xl font-black ${isDarkMode ? 'text-slate-100' : 'text-slate-900'} tracking-tighter`}>
                               {Math.round(weather.daily?.temperature_2m_max?.[idx] || 0)}° <small className="text-sm font-bold text-slate-400">{Math.round(weather.daily?.temperature_2m_min?.[idx] || 0)}°</small>
                             </span>
                             <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-1">{dayName}</span>
                           </div>
                        );
                      }) || null}
                    </>
                  ) : null}
                </div>

                {/* Soljakten Planering - Exact Sunrise & Sunset Times */}
                {weather?.daily?.sunrise?.[0] && weather?.daily?.sunset?.[0] && (() => {
                  const sunriseStr = weather.daily.sunrise[0];
                  const sunsetStr = weather.daily.sunset[0];
                  
                  const formatTime = (isoStr: string) => {
                    const d = new Date(isoStr);
                    if (isNaN(d.getTime())) return "";
                    return d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
                  };

                  const sunriseTime = formatTime(sunriseStr);
                  const sunsetTime = formatTime(sunsetStr);

                  // Calculate daylight duration in hours & minutes
                  const riseMs = new Date(sunriseStr).getTime();
                  const setMs = new Date(sunsetStr).getTime();
                  const diffMinutes = Math.max(0, Math.floor((setMs - riseMs) / 60000));
                  const hours = Math.floor(diffMinutes / 60);
                  const mins = diffMinutes % 60;

                  // Current trajectory calculation
                  const nowMs = new Date().getTime();
                  let sunPct = 0;
                  if (nowMs >= setMs) {
                    sunPct = 100;
                  } else if (nowMs <= riseMs) {
                    sunPct = 0;
                  } else {
                    sunPct = ((nowMs - riseMs) / (setMs - riseMs)) * 100;
                  }

                  return (
                    <motion.div 
                      key={`soljakten-widget-${selectedPlace.id}`}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-6 rounded-[32px] border ${
                        isDarkMode 
                          ? 'bg-gradient-to-br from-slate-900 to-slate-800/70 border-slate-800 text-slate-100 shadow-xl' 
                          : 'bg-gradient-to-br from-amber-50/55 to-orange-50/20 border-orange-100 text-slate-950 shadow-md'
                      } space-y-5`}
                    >
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <Compass className="w-5 h-5 text-sun-orange animate-spin-slow" />
                          <h4 className={`text-[10px] uppercase font-black tracking-widest ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Soljakten Planering</h4>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 bg-sun-orange/10 text-sun-orange rounded-full">
                          {hours}t {mins}m dagsljus
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {/* Sunrise */}
                        <div className={`p-4 rounded-2xl flex items-center gap-3.5 ${isDarkMode ? 'bg-slate-800/50 border border-slate-700/60' : 'bg-white border border-slate-100 shadow-sm'}`}>
                          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 animate-pulse">
                            <Sunrise className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider">Soluppgång</span>
                            <span className={`text-base font-black tracking-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-800'}`}>{sunriseTime}</span>
                          </div>
                        </div>

                        {/* Sunset */}
                        <div className={`p-4 rounded-2xl flex items-center gap-3.5 ${isDarkMode ? 'bg-slate-800/50 border border-slate-700/60' : 'bg-white border border-slate-100 shadow-sm'}`}>
                          <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 animate-pulse">
                            <Sunset className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider">Solnedgång</span>
                            <span className={`text-base font-black tracking-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-800'}`}>{sunsetTime}</span>
                          </div>
                        </div>
                      </div>

                      {/* Trajectory */}
                      <div className="pt-2">
                        <div className="flex justify-between text-[7px] font-black uppercase tracking-widest text-slate-400 mb-1">
                          <span>Uppgång</span>
                          <span>Nedgång</span>
                        </div>
                        <div className={`relative w-full h-2.5 ${isDarkMode ? 'bg-slate-850' : 'bg-slate-100'} rounded-full`}>
                          <div 
                            className="absolute top-0 left-0 h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full" 
                            style={{ width: `${sunPct}%` }}
                          />
                          <div 
                            className="absolute top-1/2 -translate-y-1/2 transition-all duration-300"
                            style={{ left: `${sunPct}%`, transform: 'translate(-50%, -50%)' }}
                          >
                            <div className="w-5 h-5 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center">
                              <Sun className="w-3 h-3 text-white fill-white" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })()}

                {/* Description */}
                <section>
                   <h3 className="text-[10px] uppercase font-black text-slate-400 mb-4 tracking-[0.4em]">Om {googleData?.realName || selectedPlace.name.replace(' (Namn saknas)', '') || selectedPlace.type}</h3>
                   <p className={`text-lg font-medium leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>{selectedPlace.description}</p>
                </section>

                {/* AI Local Guide Feature */}
                <section className="bg-gradient-to-br from-sky-600 to-indigo-700 rounded-[32px] p-8 text-white relative overflow-hidden shadow-2xl shadow-sky-900/20">
                   <div className="absolute -top-10 -right-10 w-40 h-40 bg-sun-orange/20 rounded-full blur-[60px]"></div>
                   <div className="relative z-10">
                      <div className="flex items-center gap-2 mb-4">
                         <Sparkles className="w-4 h-4 text-sun-yellow fill-sun-yellow" />
                         <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50">Lokal Guide AI</span>
                      </div>
                      
                      {aiTip ? (
                         <motion.p 
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="text-lg font-black tracking-tight italic text-sun-yellow leading-tight mb-2"
                         >
                           "{aiTip}"
                         </motion.p>
                      ) : (
                         <div className="space-y-4">
                            <p className="text-sm font-bold text-white/80">Behöver du tips på vad man kan göra här?</p>
                            <button 
                              onClick={getPlaceAiTip}
                              disabled={loadingAiTip}
                              className="w-full bg-white text-slate-900 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50"
                            >
                               {loadingAiTip ? (
                                  <Sparkles className="w-4 h-4 animate-spin" />
                               ) : (
                                  <Lightbulb className="w-4 h-4 fill-current" />
                               )}
                               {loadingAiTip ? 'Hämtar insikter...' : 'Generera Lokalt Tips'}
                            </button>
                         </div>
                      )}
                   </div>
                </section>

                {/* Facilities Grid */}
                <section>
                  <h3 className="text-[10px] uppercase font-black text-slate-400 mb-6 tracking-[0.4em]">Faciliteter</h3>
                  <div className="grid grid-cols-4 gap-4">
                    <FacilityIcon icon={<Zap className="w-5 h-5" />} label="El" active={selectedPlace.has_electricity === 1} />
                    <FacilityIcon icon={<Droplets className="w-5 h-5" />} label="Vatten" active={selectedPlace.has_water === 1} />
                    <FacilityIcon icon={<ShowerHead className="w-5 h-5" />} label="Dusch" active={selectedPlace.has_shower === 1} />
                    <FacilityIcon icon={<Wifi className="w-5 h-5" />} label="WiFi" active={selectedPlace.has_wifi === 1} />
                    <FacilityIcon icon={<Info className="w-5 h-5" />} label="Latrin" active={selectedPlace.has_latrine === 1} />
                    <FacilityIcon icon={<Flame className="w-5 h-5" />} label="Grill" active={selectedPlace.has_grill === 1} />
                    <FacilityIcon icon={<Gamepad2 className="w-5 h-5" />} label="Lek" active={selectedPlace.has_playground === 1} />
                    <FacilityIcon icon={<Accessibility className="w-5 h-5" />} label="Access" active={selectedPlace.is_accessible === 1} />
                  </div>
                </section>

                {/* User Notes Area */}
                {favorites.includes(selectedPlace.id) && (
                   <section className={`${isDarkMode ? 'bg-pink-950/15 border-pink-900/30 text-rose-300' : 'bg-pink-50 border-pink-100 text-pink-500'} p-8 rounded-[40px] border`}>
                      <div className="flex items-center gap-3 mb-6">
                        <Heart className="w-5 h-5 text-pink-500 fill-current" />
                        <h3 className="text-[10px] uppercase font-black text-pink-500 tracking-[0.4em]">Dina Anteckningar</h3>
                      </div>
                      <div className="space-y-4">
                        <textarea 
                          className={`w-full ${isDarkMode ? 'bg-slate-800 border-pink-900/40 text-rose-100 placeholder:text-pink-300/30' : 'bg-white border-pink-100 text-slate-700 placeholder:text-pink-200'} rounded-2xl p-4 text-sm font-medium outline-none focus:ring-2 focus:ring-pink-200 min-h-[100px]`}
                          placeholder="Lägg till egna anteckningar om platsen..."
                          value={favoriteDetails[selectedPlace.id]?.notes || ""}
                          onChange={(e) => updateFavDetail(selectedPlace.id, e.target.value, favoriteDetails[selectedPlace.id]?.tags || [])}
                        />
                        <div className="flex flex-wrap gap-2">
                           {['Favorit', 'Smultronställe', 'Dyrt', 'Barnvänligt', 'Tyst'].map(tag => (
                             <button
                               key={tag}
                               onClick={() => {
                                 const currentTags = favoriteDetails[selectedPlace.id]?.tags || [];
                                 const nextTags = currentTags.includes(tag) ? currentTags.filter(t => t !== tag) : [...currentTags, tag];
                                 updateFavDetail(selectedPlace.id, favoriteDetails[selectedPlace.id]?.notes || "", nextTags);
                               }}
                               className={`px-4 py-2 rounded-full text-[9px] font-black uppercase tracking-widest transition-all ${
                                 favoriteDetails[selectedPlace.id]?.tags?.includes(tag) ? 'bg-pink-500 text-white' : `${isDarkMode ? 'bg-slate-800 text-pink-300 border border-pink-900/35' : 'bg-white text-pink-400 border border-pink-100'}`
                               }`}
                             >
                               {tag}
                             </button>
                           ))}
                        </div>
                      </div>
                   </section>
                )}

                {/* Contact Section */}
                <section className="space-y-6">
                   <div className={`p-8 rounded-[40px] border shadow-inner ${isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-100'}`}>
                      <h3 className="text-[10px] uppercase font-black text-slate-400 mb-4 tracking-[0.4em]">Beskrivning</h3>
                      <p className={`text-lg font-bold leading-relaxed italic ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                        "{selectedPlace.description || "En fantastisk destination som väntar på att upptäckas."}"
                      </p>
                   </div>
                   
                   {selectedPlace.website && (
                    <a href={selectedPlace.website} target="_blank" className={`flex items-center gap-5 p-6 ${isDarkMode ? 'bg-slate-800 border-slate-700/80 text-rose-100' : 'bg-white border-slate-100 text-slate-900'} rounded-[32px] shadow-xl hover:scale-[1.02] transition-all group`}>
                      <div className="w-14 h-14 bg-sky-100 rounded-2xl flex items-center justify-center text-sky-600 shadow-lg shadow-sky-100/50">
                        <Navigation className="w-6 h-6 fill-current" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="block text-[8px] font-black uppercase text-slate-400 tracking-widest mb-1">Webbplats</span>
                        <span className={`block font-black ${isDarkMode ? 'text-slate-100' : 'text-slate-800'} text-base truncate`}>{selectedPlace.website.replace('https://', '').replace('http://', '').split('/')[0]}</span>
                      </div>
                      <div className={`p-3 ${isDarkMode ? 'bg-slate-705 border border-slate-700/50 text-slate-300' : 'bg-slate-50 text-slate-400'} rounded-xl group-hover:bg-sun-orange group-hover:text-white transition-colors`}>
                         <Share2 className="w-4 h-4" />
                      </div>
                    </a>
                  )}
                </section>

                {/* Events Section */}
                <section>
                   <h4 className="text-[9px] uppercase font-black text-slate-400 mb-8 tracking-[0.4em] flex items-center gap-3">
                    <Calendar className="w-4 h-4" /> Lokal Puls
                  </h4>
                  {loadingExtras ? (
                    <div className="space-y-4">
                      {[1, 2].map(i => (
                        <div key={i} className={`animate-pulse h-20 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'} rounded-[28px]`} />
                      ))}
                    </div>
                  ) : events.length > 0 ? (
                    <div className="space-y-4">
                      {events.map((event, i) => (
                        <a key={i} href={event.url} target="_blank" rel="noopener noreferrer" className={`flex justify-between items-center group ${isDarkMode ? 'bg-slate-800 border-slate-700/50 hover:bg-slate-700/50 text-slate-100' : 'bg-white border-slate-50 hover:bg-slate-50 hover:border-slate-100'} p-6 rounded-[28px] transition-all shadow-sm`}>
                          <div className={`flex-1 pr-6 border-r ${isDarkMode ? 'border-slate-700' : 'border-slate-100'} mr-6`}>
                            <p className={`font-black text-base ${isDarkMode ? 'text-slate-100' : 'text-slate-800'} group-hover:text-sun-orange transition-colors tracking-tight leading-none mb-1`}>{event.name}</p>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{event.venue}</p>
                          </div>
                          <span className="text-[10px] font-black text-sun-orange italic shrink-0">{event.date}</span>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <div className={`text-center py-10 ${isDarkMode ? 'bg-slate-800/40 border-slate-705/30' : 'bg-slate-50/50 border-slate-200'} rounded-[40px] border border-dashed`}>
                      <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">Inga evenemang sparade</p>
                    </div>
                  )}
                </section>

                {/* Action Buttons */}
                <div className="flex gap-4">
                   <a href={`https://www.google.com/maps/search/?api=1&query=${selectedPlace.lat},${selectedPlace.lon}`} target="_blank" className="flex-1 bg-sky-600 hover:bg-sky-500 text-white text-center py-5 rounded-[28px] font-black text-sm uppercase tracking-widest shadow-xl shadow-sky-600/30 active:scale-95 transition-all flex items-center justify-center gap-3">
                    <Navigation className="w-4 h-4 fill-white" /> Hitta Hit
                  </a>
                  <button 
                    onClick={() => {
                      if (navigator.share) {
                        navigator.share({
                          title: googleData?.realName || selectedPlace.name.replace(' (Namn saknas)', '') || selectedPlace.type,
                          text: `Kolla in ${googleData?.realName || selectedPlace.name.replace(' (Namn saknas)', '') || selectedPlace.type} på Soljakten!`,
                          url: window.location.href
                        }).catch(() => {});
                      }
                    }}
                    className="p-5 bg-sun-orange text-white rounded-[28px] hover:bg-orange-600 active:scale-95 transition-all shadow-xl shadow-orange-500/20"
                    title="Dela"
                  >
                    <Share2 className="w-6 h-6" />
                  </button>
                  {selectedPlace.phone && (
                    <a href={`tel:${selectedPlace.phone}`} className={`p-5 ${isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'} rounded-[28px] active:scale-95 transition-all`}>
                      <Phone className="w-6 h-6" />
                    </a>
                  )}
                  {selectedPlace.website && (
                    <a href={selectedPlace.website} target="_blank" className={`p-5 ${isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'} rounded-[28px] active:scale-95 transition-all`}>
                      <Globe className="w-6 h-6" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Persistent Filters Bar (Desktop/Tablets) */}
      <AnimatePresence>
        {showFilters && (
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            className={`absolute bottom-0 left-0 right-0 z-[3000] ${isDarkMode ? 'bg-slate-900 border-t border-slate-800 text-slate-100' : 'bg-white border-t border-slate-100 text-slate-900'} p-8 pt-10 rounded-t-[40px] shadow-3xl lg:hidden`}
          >
             <div className="max-w-xs mx-auto space-y-10">
                <div className="flex items-center justify-between">
                   <h3 className="font-black uppercase tracking-widest text-xs">Filter</h3>
                   <button onClick={() => setShowFilters(false)} className="p-2"><X className="w-5 h-5"/></button>
                </div>
                
                <div className="space-y-4">
                  <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Kategori</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {['Camping', 'Ställplats', 'Gästhamn'].map(type => (
                       <button 
                        key={type}
                        onClick={() => toggleType(type)}
                        className={`py-3 rounded-2xl text-[10px] font-black transition-all border uppercase tracking-widest ${filterTypes.includes(type) ? 'bg-sky-600 border-sky-600 text-white shadow-md shadow-sky-600/20' : `${isDarkMode ? 'bg-slate-800 border-slate-705/50 text-slate-300 hover:border-sky-500' : 'bg-white border-slate-200 text-slate-600 hover:border-sky-300'}`}`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Faciliteter</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => setFilterPets(!filterPets)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterPets ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <PawPrint className="w-3 h-3" /> Husdjur
                    </button>
                    <button 
                      onClick={() => setFilterElectricity(!filterElectricity)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterElectricity ? 'bg-amber-500 border-amber-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Zap className="w-3 h-3" /> Elanslutning
                    </button>
                    <button 
                      onClick={() => setFilterShower(!filterShower)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterShower ? 'bg-sky-500 border-sky-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <ShowerHead className="w-3 h-3" /> Dusch
                    </button>
                    <button 
                      onClick={() => setFilterWifi(!filterWifi)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterWifi ? 'bg-indigo-500 border-indigo-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Wifi className="w-3 h-3" /> WiFi
                    </button>
                    <button 
                      onClick={() => setFilterLatrine(!filterLatrine)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterLatrine ? 'bg-amber-600 border-amber-600 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Info className="w-3 h-3" /> Latrin
                    </button>
                    <button 
                      onClick={() => setFilterGrill(!filterGrill)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterGrill ? 'bg-red-500 border-red-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Flame className="w-3 h-3" /> Grill
                    </button>
                    <button 
                      onClick={() => setFilterPlayground(!filterPlayground)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterPlayground ? 'bg-pink-400 border-pink-400 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Gamepad2 className="w-3 h-3" /> Lekplats
                    </button>
                    <button 
                      onClick={() => setFilterAccess(!filterAccess)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterAccess ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Accessibility className="w-3 h-3" /> Tillgänglig
                    </button>
                    <button 
                      onClick={() => setFilterWater(!filterWater)}
                      className={`py-3 px-4 rounded-2xl text-[10px] font-black border flex items-center gap-2 uppercase tracking-widest ${filterWater ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
                    >
                      <Droplets className="w-3 h-3" /> Vatten
                    </button>
                  </div>
                </div>

                <div className="space-y-4 border-t border-slate-100 pt-6">
                  <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic flex items-center gap-2"><Sparkles className="w-3 h-3 text-sun-orange"/> Planera AI Rutt</h4>
                  <div className="space-y-3">
                    <div className={`flex ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'} p-1 rounded-xl gap-1`}>
                      {[
                        { id: 'husbil', label: 'Husbil', icon: Truck },
                        { id: 'tält', label: 'Tält', icon: Tent },
                        { id: 'båt', label: 'Båt', icon: Anchor }
                      ].map(type => (
                        <button 
                          key={type.id}
                          onClick={() => setAiHolidayType(type.id)}
                          className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${aiHolidayType === type.id ? `${isDarkMode ? 'bg-slate-700 text-slate-100 shadow-md' : 'bg-white shadow-sm text-slate-900'}` : 'text-slate-400 hover:text-slate-605'}`}
                        >
                          <type.icon className="w-3 h-3" />
                          {type.label}
                        </button>
                      ))}
                    </div>
                    <input 
                      type="text" 
                      placeholder="Startplats (t.ex. Stockholm)..."
                      className={`w-full text-[10px] uppercase font-black tracking-widest ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-900'} rounded-xl px-4 py-3 focus:outline-none focus:border-sun-orange transition-colors`}
                      value={aiStartLocation}
                      onChange={(e) => setAiStartLocation(e.target.value)}
                    />
                    <button 
                       onClick={() => {
                          setShowFilters(false);
                          handleAiPlan();
                       }}
                       disabled={isPlanning}
                       className="w-full bg-gradient-to-r from-sun-orange to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-xl shadow-orange-500/30 font-black uppercase tracking-widest text-[10px] py-4 rounded-xl disabled:opacity-50 transition-all"
                    >
                      {isPlanning ? 'Planerar rutt...' : `Generera ${aiHolidayType === 'båt' ? 'Sjöväg' : 'Rutt'}`}
                    </button>
                  </div>
                </div>

                <div className="space-y-4 pt-6">
                   <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic flex items-center gap-2">Offline-stöd</h4>
                   <button 
                    onClick={() => {
                      setApiErrors(prev => [...prev, "SUCCESS: Nya platser och dina favoriter hålls ständigt nedladdade i bakgrunden."]);
                    }}
                    className={`w-full flex items-center justify-between p-4 ${isDarkMode ? 'bg-slate-800 border border-slate-700/50 text-slate-100' : 'bg-slate-50 border border-slate-100 text-slate-900'} rounded-2xl active:scale-95 transition-all group`}
                   >
                     <div className="flex items-center gap-3">
                        <div className={`p-2 ${isDarkMode ? 'bg-slate-700' : 'bg-white shadow-sm'} rounded-lg group-hover:bg-sun-orange group-hover:text-white transition-colors`}>
                          <Compass className="w-4 h-4" />
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>Ladda ner detta område</span>
                     </div>
                     <Sparkles className="w-4 h-4 text-slate-200" />
                   </button>
                </div>

                <button onClick={() => setShowFilters(false)} className="w-full bg-sun-orange text-white py-5 rounded-3xl font-black uppercase tracking-widest shadow-xl">
                  Visa {filteredPlaces.length} resultat
                </button>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Favorite Confirmation Modal */}
      <AnimatePresence>
        {placeToConfirmFavorite !== null && (
          <div className="absolute inset-0 z-[4000] flex items-center justify-center p-4">
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
               onClick={() => setPlaceToConfirmFavorite(null)}
             />
             <motion.div 
               initial={{ opacity: 0, scale: 0.95, y: 20 }}
               animate={{ opacity: 1, scale: 1, y: 0 }}
               exit={{ opacity: 0, scale: 0.95, y: 20 }}
               className="relative w-full max-w-sm bg-white rounded-[32px] p-8 shadow-2xl text-center"
             >
                <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Heart className={`w-8 h-8 ${favorites.includes(placeToConfirmFavorite) ? 'fill-pink-500 text-pink-500' : 'text-pink-500'}`} />
                </div>
                <h3 className="font-black uppercase tracking-widest text-xl italic text-slate-800 mb-2">
                  {favorites.includes(placeToConfirmFavorite) ? 'Ta bort favorit?' : 'Lägg till favorit?'}
                </h3>
                <p className="text-slate-500 text-sm mb-8">
                  {favorites.includes(placeToConfirmFavorite) 
                    ? 'Är du säker på att du vill ta bort den här platsen från dina favoriter?' 
                    : 'Vill du spara den här platsen i dina favoriter så du enkelt hittar tillbaka?'}
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => setPlaceToConfirmFavorite(null)}
                    className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl font-black uppercase tracking-widest text-xs transition-colors"
                  >
                    Avbryt
                  </button>
                  <button 
                    onClick={() => {
                      toggleFavorite(placeToConfirmFavorite);
                      setPlaceToConfirmFavorite(null);
                    }}
                    className="flex-1 py-4 bg-pink-500 hover:bg-pink-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-colors shadow-lg shadow-pink-500/30"
                  >
                    {favorites.includes(placeToConfirmFavorite) ? 'Ta bort' : 'Lägg till'}
                  </button>
                </div>
             </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Auth Modal */}
      <AnimatePresence>
        {showAuthModal && (
          <div className="absolute inset-0 z-[4000] flex items-center justify-center p-4">
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
               onClick={() => setShowAuthModal(false)}
             />
             <motion.div 
               initial={{ opacity: 0, scale: 0.95, y: 20 }}
               animate={{ opacity: 1, scale: 1, y: 0 }}
               exit={{ opacity: 0, scale: 0.95, y: 20 }}
               className="relative w-full max-w-sm bg-white rounded-[32px] p-8 shadow-2xl"
             >
                <div className="flex justify-between items-center mb-8">
                  <h3 className="font-black uppercase tracking-widest text-lg italic text-sky-900">
                    {user ? 'Mina Sidor' : (authMode === 'login' ? 'Logga in' : 'Skapa konto')}
                  </h3>
                  <button onClick={() => setShowAuthModal(false)} className="p-2"><X className="w-5 h-5 text-slate-400"/></button>
                </div>

                {user ? (
                   <div className="text-center space-y-6">
                      <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                        <User className="w-10 h-10" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Inloggad som</p>
                        <p className="font-black text-2xl text-slate-800">{user.username}</p>
                      </div>

                      {isAdmin && (
                        <button 
                          onClick={() => { setShowAuthModal(false); setShowAdminModal(true); }}
                          className="w-full bg-slate-900 text-white font-black uppercase tracking-widest text-xs py-3 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-md shadow-slate-900/20 active:scale-95"
                        >
                          <Settings2 className="w-4 h-4" /> Admin-panel
                        </button>
                      )}

                      <div className="bg-slate-50 rounded-2xl p-4 flex flex-col gap-3 text-sm font-bold min-h-[100px] max-h-[160px] overflow-y-auto">
                         <div className="flex justify-between items-center bg-white/50 p-2 rounded-xl border border-slate-100">
                           <span className="text-slate-500 text-[10px] uppercase font-black tracking-widest">Dina Planerade Rutter ({savedRoutes.length})</span>
                         </div>
                         <div className="flex flex-col gap-2">
                           {savedRoutes.map(r => (
                             <button
                               key={r.id}
                               onClick={() => {
                                 setShowAuthModal(false);
                                 setAiSuggestion(r.route_data);
                               }}
                               className="text-left bg-white p-3 flex flex-col gap-1 rounded-xl border border-slate-100 shadow-sm active:scale-95 transition-all w-full"
                             >
                                <span className="font-black text-slate-800 tracking-tight block truncate pr-2 w-full">{r.title}</span>
                                <div className="flex justify-between items-center w-full">
                                  <span className="text-[9px] uppercase tracking-widest text-slate-400">{r.holiday_type}</span>
                                  <span className="text-[9px] text-slate-400">{new Date(r.created_at).toLocaleDateString('sv-SE')}</span>
                                </div>
                             </button>
                           ))}
                           {savedRoutes.length === 0 && (
                             <span className="text-xs text-slate-400 font-medium italic text-center py-4">Inga rutter sparade.</span>
                           )}
                         </div>
                      </div>

                      <div className="bg-slate-50 rounded-2xl p-4 flex flex-col gap-3 text-sm font-bold min-h-[100px] max-h-[160px] overflow-y-auto">
                         <div className="flex justify-between items-center bg-white/50 p-2 rounded-xl border border-slate-100">
                           <span className="text-slate-500 text-[10px] uppercase font-black tracking-widest">Dina Sparade {favorites.length} St</span>
                         </div>
                         <div className="flex flex-col gap-2">
                           {places.filter(p => favorites.includes(p.id)).map(p => (
                              <button 
                                key={p.id}
                                onClick={() => {
                                  setShowAuthModal(false);
                                  handleMarkerClick(p);
                                }}
                                className="text-left bg-white p-3 rounded-xl border border-slate-100 shadow-sm active:scale-95 transition-all w-full flex items-center justify-between"
                              >
                                <span className="font-black text-slate-800 tracking-tight block truncate pr-2">{p.name}</span>
                                <Heart className="w-4 h-4 text-pink-500 fill-current shrink-0" />
                              </button>
                           ))}
                           {favorites.length === 0 && (
                             <span className="text-xs text-slate-400 font-medium italic text-center py-4">Inga platser sparade ännu.</span>
                           )}
                         </div>
                      </div>
                      <button 
                        onClick={handleLogout}
                        className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-black uppercase tracking-widest text-xs py-4 rounded-2xl flex items-center justify-center gap-2 transition-all"
                      >
                         <LogOut className="w-4 h-4" /> Logga ut
                      </button>
                   </div>
                ) : (
                   <form onSubmit={handleAuth} className="space-y-4">
                      {authError && (
                        <div className="p-3 bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-widest rounded-xl text-center">
                          {authError}
                        </div>
                      )}
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-4 mb-1 block">Användarnamn</label>
                        <input 
                           type="text" 
                           value={username} 
                           onChange={e => setUsername(e.target.value)} 
                           className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-sun-orange focus:ring-2 focus:ring-sun-orange/20 transition-all"
                           required 
                           autoFocus
                        />
                      </div>
                      <div>
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-4 mb-1 block">Lösenord</label>
                        <input 
                           type="password" 
                           value={password} 
                           onChange={e => setPassword(e.target.value)} 
                           className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-sun-orange focus:ring-2 focus:ring-sun-orange/20 transition-all"
                           required 
                        />
                      </div>
                      <button 
                        type="submit" 
                        className="w-full bg-sun-orange hover:bg-orange-600 text-white font-black uppercase tracking-widest text-xs py-4 rounded-xl transition-all shadow-lg shadow-sun-orange/30 mt-4"
                      >
                         {authMode === 'login' ? 'Logga in' : 'Skapa konto'}
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setAuthMode(m => m === 'login' ? 'register' : 'login')}
                        className="w-full text-center text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-sun-orange transition-colors"
                      >
                         {authMode === 'login' ? 'Inget konto? Skapa här' : 'Har du redan konto? Logga in'}
                      </button>
                   </form>
                )}
             </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Version Status Bar */}
      <footer className="hidden lg:flex bg-sky-900 text-sky-100 text-[10px] px-8 py-3 justify-between items-center z-[3001] border-t border-sky-800 relative">
        {isOffline && (
           <div className="absolute inset-0 bg-red-500/20 backdrop-blur-md flex items-center justify-center">
             <span className="font-black uppercase tracking-[0.2em] italic text-red-100 flex items-center gap-2">
               <Wifi className="w-3 h-3" /> Offline. Viss funktionalitet kan saknas.
             </span>
           </div>
        )}
        <div className="flex items-center space-x-8">
          <span className="flex items-center space-x-3">
            <span className={`w-2.5 h-2.5 rounded-full shadow-[0_0_12px_rgba(34,197,94,0.8)] ${isOffline ? 'bg-red-500 shadow-red-500/80' : 'bg-green-500 animate-pulse'}`}></span>
            <span className="opacity-70 font-black uppercase tracking-[0.2em] italic">{isOffline ? 'Offline' : 'System Online'} • {places.length} Platser Redo</span>
          </span>
          <span className="opacity-30 uppercase tracking-[0.2em] font-bold">One.com Powered • Öppen Data</span>
        </div>
        <div className="flex items-center gap-6">
           <span className="opacity-40 uppercase tracking-[0.3em] font-black italic">Soljakten v1.4 Mobile</span>
        </div>
      </footer>
      
      {/* Admin Modal */}
      <AnimatePresence>
        {showAdminModal && (
          <div className="absolute inset-0 z-[4000] flex items-center justify-center p-4">
             <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
               onClick={() => setShowAdminModal(false)}
             />
             <motion.div 
               initial={{ opacity: 0, scale: 0.95, y: 20 }}
               animate={{ opacity: 1, scale: 1, y: 0 }}
               exit={{ opacity: 0, scale: 0.95, y: 20 }}
               className="relative w-full max-w-lg bg-white rounded-[32px] p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
             >
                <div className="flex justify-between items-center mb-8">
                  <h3 className="font-black uppercase tracking-widest text-xl italic text-slate-800">
                    Admin-panel
                  </h3>
                  <button onClick={() => setShowAdminModal(false)} className="p-2 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"><X className="w-5 h-5 text-slate-600"/></button>
                </div>

                {!adminStats ? (
                  <div className="flex justify-center p-8">
                    <Sun className="w-8 h-8 text-slate-300 animate-spin-slow" />
                  </div>
                ) : (
                  <div className="space-y-8 text-left">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-sky-50 rounded-2xl p-4 text-center">
                        <span className="text-[10px] font-black uppercase text-sky-600 tracking-widest block mb-1">Användare</span>
                        <span className="text-3xl font-black text-sky-900">{adminStats.stats.users}</span>
                      </div>
                      <div className="bg-amber-50 rounded-2xl p-4 text-center">
                        <span className="text-[10px] font-black uppercase text-amber-600 tracking-widest block mb-1">Rutter</span>
                        <span className="text-3xl font-black text-amber-900">{adminStats.stats.routes}</span>
                      </div>
                      <div className="bg-pink-50 rounded-2xl p-4 text-center">
                        <span className="text-[10px] font-black uppercase text-pink-600 tracking-widest block mb-1">Sparade</span>
                        <span className="text-3xl font-black text-pink-900">{adminStats.stats.favorites}</span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Senaste användare (Topp 50)</h4>
                      <div className="flex flex-col gap-2">
                        {adminStats.users.map((u: any) => (
                          <div key={u.id} className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center">
                                <User className="w-4 h-4 text-slate-500" />
                              </div>
                              <span className="font-bold text-slate-700">{u.username}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-bold">{new Date(u.created_at).toLocaleDateString('sv-SE')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
             </motion.div>
          </div>
        )}
      </AnimatePresence>
      
      {/* Fullscreen Image Modal */}
      <AnimatePresence>
        {showFullscreenImage && selectedPlace && (
          <motion.div 
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             className="fixed inset-0 z-[4000] bg-black/95 backdrop-blur-xl flex items-center justify-center"
          >
            <button 
               onClick={() => setShowFullscreenImage(false)}
               className="absolute top-6 right-6 p-4 bg-white/10 text-white rounded-full hover:bg-white/20 transition-all z-10"
            >
               <X className="w-6 h-6" />
            </button>
            
            <img 
               src={(() => {
                  const urls = googleData?.image_urls || safeParseImageUrls(selectedPlace.image_urls);
                  return urls[activeImageIndex] || selectedPlace.image_url || CATEGORY_STYLES[selectedPlace.type]?.fallback || CATEGORY_STYLES['Annat'].fallback;
               })()} 
               onError={(e) => {
                  const fallback = CATEGORY_STYLES[selectedPlace.type]?.fallback || CATEGORY_STYLES['Annat'].fallback;
                  if (e.currentTarget.src !== window.location.origin + fallback) {
                    e.currentTarget.src = fallback;
                  }
               }}
               alt={selectedPlace.name} 
               className="max-w-full max-h-[90vh] object-contain"
               referrerPolicy="no-referrer"
            />
            
            {/* Fullscreen Modal Image Controls */}
            {(() => {
              const urls = googleData?.image_urls || safeParseImageUrls(selectedPlace.image_urls);
              if (urls.length > 1) {
                return (
                  <>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setActiveImageIndex(prev => (prev > 0 ? prev - 1 : urls.length - 1)); }}
                      className="absolute left-6 top-1/2 -translate-y-1/2 p-6 bg-white/10 text-white rounded-full hover:bg-white/20 transition-all"
                    >
                       <Compass className="w-8 h-8 -rotate-90" />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setActiveImageIndex(prev => (prev < urls.length - 1 ? prev + 1 : 0)); }}
                      className="absolute right-6 top-1/2 -translate-y-1/2 p-6 bg-white/10 text-white rounded-full hover:bg-white/20 transition-all"
                    >
                       <Compass className="w-8 h-8 rotate-90" />
                    </button>
                    <div className="absolute bottom-12 flex gap-3">
                       {urls.map((_: any, i: number) => (
                         <button 
                           key={i} 
                           onClick={(e) => { e.stopPropagation(); setActiveImageIndex(i); }}
                           className={`w-3 h-3 rounded-full border border-white/50 transition-all ${activeImageIndex === i ? 'bg-white scale-125' : 'bg-white/20'}`}
                         />
                       ))}
                    </div>
                  </>
                );
              }
              return null;
            })()}
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* GDPR Consent Banner */}
      <AnimatePresence>
        {!hasAcceptedGDPR && (
          <motion.div
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-[5000] p-4 lg:p-8 pointer-events-none"
          >
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-4xl mx-auto flex flex-col md:flex-row items-center gap-6 p-6 md:p-8 pointer-events-auto ring-4 ring-sky-50">
              <div className="flex-1">
                <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2 mb-2">
                  <Cookie className="w-6 h-6 text-sun-orange fill-sun-orange/20" />
                  Din Data, Dina Regler
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  För att erbjuda dig en så bra upplevelse som möjligt använder vi cookies och lokal lagring. Vi sparar 
                  dina favoriter, rutter och tillåter dig använda din GPS-position för att hitta smultronställen i närheten. 
                  Läs vår <a href="#" onClick={(e) => { e.preventDefault(); setApiErrors(prev => [...prev, 'INFO: Vi värnar om din integritet. Vi säljer aldrig din data, all känslig platsinformation lagras enbart lokalt på din enhet (GDPR).']) }} className="text-sky-600 hover:underline">integritetspolicy</a> för mer detaljer.
                </p>
              </div>
              <div className="flex gap-3 shrink-0 w-full md:w-auto">
                <button
                  onClick={() => {
                    localStorage.setItem('gdpr_consent', 'true');
                    setHasAcceptedGDPR(true);
                  }}
                  className="w-full md:w-auto bg-sky-900 hover:bg-sky-950 text-white font-bold py-4 px-8 rounded-2xl shadow-xl shadow-sky-900/20 transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Shield className="w-5 h-5 fill-white/20" />
                  Jag accepterar (GDPR)
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
