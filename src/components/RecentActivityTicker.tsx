import { Megaphone } from 'lucide-react';
import type { Consumption } from '../types';

interface RecentActivityTickerProps {
  consumptions: Consumption[];
  isLoading?: boolean;
}

function formatShortTime(dateStr: string): string {
  const base = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T');
  const hasTimezone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(base);
  const date = new Date(hasTimezone ? base : `${base}Z`);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;

  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function RecentActivityTicker({ consumptions, isLoading }: RecentActivityTickerProps) {
  const items = consumptions.slice(0, 10);
  const durationSeconds = Math.max(18, items.length * 5);

  return (
    <div
      className="bg-white/90 backdrop-blur-xs border border-cyan-100 rounded-2xl px-3 py-2 shadow-xs flex items-center gap-2.5 overflow-hidden"
      aria-label="Últimos consumos e anotações registradas"
    >
      <div className="shrink-0 flex items-center gap-1.5 bg-cyan-50 text-cyan-700 border border-cyan-100 px-2 py-1 rounded-xl">
        <Megaphone className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[10px] font-extrabold uppercase tracking-wider">Últimos</span>
      </div>

      <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        {isLoading ? (
          <p className="text-xs text-slate-400 font-medium truncate">
            Carregando registros recentes...
          </p>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-500 font-medium truncate">
            Nenhum consumo ou anotação registrada ainda.
          </p>
        ) : (
          <div
            className="flex w-max items-center gap-6 animate-ticker-marquee"
            style={{ animationDuration: `${durationSeconds}s` }}
          >
            {[0, 1].map((dupIndex) => (
              <div key={dupIndex} className="flex items-center gap-6 shrink-0">
                {items.map((item) => {
                  const isFiado = item.payment_method === 'fiado';
                  const timeLabel = formatShortTime(item.created_at);
                  return (
                    <span
                      key={`${dupIndex}-${item.id}`}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-700 whitespace-nowrap"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isFiado ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                      />
                      <strong className="font-bold text-slate-900">
                        {item.user_name || 'Colaborador'}
                      </strong>
                      <span>
                        registrou {item.quantity} {item.quantity > 1 ? 'picolés' : 'picolé'}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          isFiado
                            ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                        }`}
                      >
                        {isFiado ? 'Anotado' : 'Pix'}
                      </span>
                      {timeLabel && (
                        <span className="text-[11px] text-slate-400 font-medium">
                          · {timeLabel}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
