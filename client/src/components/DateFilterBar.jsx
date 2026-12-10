import { Calendar, MapPin } from 'lucide-react';
import { DATE_PRESETS, LOCATIONS } from '../utils/constants';

export const DateFilterBar = ({
  preset,
  onPresetChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  location = '',
  onLocationChange,
  showAllPreset = false,
  showLocationFilter = true,
}) => {
  const presets = showAllPreset
    ? DATE_PRESETS
    : DATE_PRESETS.filter((p) => p.value !== 'all');

  return (
    <div className="card p-3.5 sm:p-4 flex flex-col gap-3 no-print">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            <Calendar className="w-3.5 h-3.5" />
            Period:
          </span>
          {presets.map((p) => {
            const active = preset === p.value;
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => onPresetChange(p.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {showLocationFilter && onLocationChange && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
              <MapPin className="w-3.5 h-3.5" />
              Location:
            </span>
            {['', ...LOCATIONS].map((loc) => {
              const active = location === loc;
              return (
                <button
                  key={loc || 'all'}
                  type="button"
                  onClick={() => onLocationChange(loc)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {loc || 'All Locations'}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              From
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="input-field !w-auto !py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              To
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="input-field !w-auto !py-1.5 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
};
