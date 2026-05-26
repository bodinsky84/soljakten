import { useMap } from 'react-leaflet';
import { Compass, Plus, Minus } from 'lucide-react';

export const GpsControl = ({ onLocate, hasOpenPanel }: { onLocate: (lat: number, lon: number) => void, hasOpenPanel: boolean }) => {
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

export const MapZoomControls = ({ hasOpenPanel }: { hasOpenPanel: boolean }) => {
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
