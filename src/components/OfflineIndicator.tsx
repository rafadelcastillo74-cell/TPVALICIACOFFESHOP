import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-14 lg:bottom-4 left-3 z-50 bg-[#B45309] text-white text-xs font-semibold px-3 py-2 rounded-lg shadow-lg inline-flex items-center gap-2">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Sin conexión · Mostrando datos guardados</span>
    </div>
  );
}
