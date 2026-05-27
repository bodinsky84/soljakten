import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { api, HttpError } from '../lib/api';
import type { Review, User } from '../types';

interface PlaceReviewsResponse {
  placeId: number;
  avgRating: number;
  ratingCount: number;
  reviews: Review[];
}

export function StarRow({
  value,
  size = 'sm',
  className = '',
}: {
  value: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const px = size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-5 h-5' : 'w-6 h-6';
  const rounded = Math.round(value);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${px} ${n <= rounded ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-600'}`}
        />
      ))}
    </span>
  );
}

export function RatingPill({
  avg,
  count,
  isDarkMode,
}: {
  avg: number;
  count: number;
  isDarkMode: boolean;
}) {
  if (!count) return null;
  return (
    <div
      className={`flex-[0_0_auto] min-w-[120px] bg-gradient-to-br ${
        isDarkMode
          ? 'from-amber-950/40 to-yellow-900/10 border-amber-800/50 text-amber-300'
          : 'from-yellow-50 to-amber-100 border-amber-200 text-amber-600'
      } p-6 rounded-[32px] border flex flex-col items-center`}
    >
      <Star className="w-6 h-6 text-amber-500 fill-amber-500 mb-2" />
      <span className={`text-3xl font-black tracking-tighter ${isDarkMode ? 'text-amber-400' : 'text-amber-600'}`}>
        {avg.toFixed(1)}
      </span>
      <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-1">
        {count} {count === 1 ? 'Omdöme' : 'Omdömen'}
      </span>
    </div>
  );
}

function StarSelect({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          aria-label={`${n} av 5 stjärnor`}
          className="p-1 active:scale-90 transition-transform disabled:opacity-50"
        >
          <Star
            className={`w-7 h-7 ${n <= shown ? 'text-amber-500 fill-amber-500' : 'text-slate-300 dark:text-slate-600'}`}
          />
        </button>
      ))}
    </div>
  );
}

interface ReviewsSectionProps {
  placeId: number;
  user: User | null;
  isDarkMode: boolean;
  onUpdated?: (avg: number, count: number) => void;
}

export function ReviewsSection({ placeId, user, isDarkMode, onUpdated }: ReviewsSectionProps) {
  const [data, setData] = useState<PlaceReviewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api<PlaceReviewsResponse>(`/api/reviews/place/${placeId}`, { auth: false })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (user) {
          const own = res.reviews.find((r) => r.user_id === user.id);
          if (own) {
            setRating(own.rating);
            setComment(own.comment || '');
          } else {
            setRating(0);
            setComment('');
          }
        }
      })
      .catch((e: HttpError) => !cancelled && setError(e.message || 'Kunde inte hämta omdömen'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [placeId, user?.id]);

  const ownReview = user && data ? data.reviews.find((r) => r.user_id === user.id) : null;

  async function submit() {
    if (!user || rating < 1) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api<{ ok: true; avgRating: number; ratingCount: number }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ placeId, rating, comment: comment.trim() || undefined }),
      });
      const refreshed = await api<PlaceReviewsResponse>(`/api/reviews/place/${placeId}`, { auth: false });
      setData(refreshed);
      setShowForm(false);
      onUpdated?.(res.avgRating, res.ratingCount);
    } catch (e: any) {
      setError(e?.message || 'Kunde inte spara omdöme');
    } finally {
      setSubmitting(false);
    }
  }

  async function remove() {
    if (!user) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api<{ ok: true; avgRating: number; ratingCount: number }>(
        `/api/reviews/place/${placeId}`,
        { method: 'DELETE' },
      );
      const refreshed = await api<PlaceReviewsResponse>(`/api/reviews/place/${placeId}`, { auth: false });
      setData(refreshed);
      setRating(0);
      setComment('');
      onUpdated?.(res.avgRating, res.ratingCount);
    } catch (e: any) {
      setError(e?.message || 'Kunde inte ta bort omdöme');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] uppercase font-black text-slate-400 tracking-[0.4em]">Omdömen</h3>
        {data && data.ratingCount > 0 && (
          <div className="flex items-center gap-2">
            <StarRow value={data.avgRating} size="sm" />
            <span className={`text-sm font-black ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
              {data.avgRating.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400 font-bold">({data.ratingCount})</span>
          </div>
        )}
      </div>

      {user ? (
        <div
          className={`rounded-[28px] p-5 border ${
            isDarkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-100'
          } space-y-4`}
        >
          {showForm || !ownReview ? (
            <>
              <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                {ownReview ? 'Redigera ditt omdöme' : 'Skriv ett omdöme'}
              </p>
              <StarSelect value={rating} onChange={setRating} disabled={submitting} />
              <textarea
                className={`w-full rounded-2xl p-4 text-sm font-medium outline-none focus:ring-2 focus:ring-amber-300 min-h-[80px] ${
                  isDarkMode
                    ? 'bg-slate-900 border border-slate-700 text-slate-100 placeholder:text-slate-500'
                    : 'bg-slate-50 border border-slate-100 text-slate-700 placeholder:text-slate-400'
                }`}
                placeholder="Hur var det här stället? (frivilligt)"
                maxLength={2000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={submitting}
              />
              {error && <p className="text-xs text-rose-500 font-bold">{error}</p>}
              <div className="flex gap-2">
                <button
                  onClick={submit}
                  disabled={submitting || rating < 1}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 text-white py-3 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Sparar…' : ownReview ? 'Uppdatera' : 'Publicera'}
                </button>
                {ownReview && (
                  <button
                    onClick={() => setShowForm(false)}
                    disabled={submitting}
                    className={`px-4 py-3 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all ${
                      isDarkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Avbryt
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-black uppercase tracking-widest text-slate-400">Ditt omdöme</p>
              <StarRow value={ownReview.rating} size="md" />
              {ownReview.comment && (
                <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {ownReview.comment}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setShowForm(true)}
                  className={`flex-1 py-3 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all ${
                    isDarkMode ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Ändra
                </button>
                <button
                  onClick={remove}
                  disabled={submitting}
                  className="px-4 py-3 rounded-2xl font-black text-xs uppercase tracking-widest text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 active:scale-95 transition-all disabled:opacity-50"
                >
                  Ta bort
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className={`text-sm font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          Logga in för att lämna ett omdöme.
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-400 font-bold">Laddar omdömen…</div>
      ) : data && data.reviews.length > 0 ? (
        <ul className="space-y-3">
          {data.reviews
            .filter((r) => !user || r.user_id !== user.id)
            .map((r) => (
              <li
                key={r.id}
                className={`rounded-[24px] p-4 border ${
                  isDarkMode ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-100'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-black ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                    {r.display_name || r.username || 'Anonym'}
                  </span>
                  <StarRow value={r.rating} size="xs" />
                </div>
                {r.comment && (
                  <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {r.comment}
                  </p>
                )}
              </li>
            ))}
        </ul>
      ) : (
        <div className="text-xs text-slate-400 font-bold">Inga omdömen ännu — bli först!</div>
      )}
    </section>
  );
}
