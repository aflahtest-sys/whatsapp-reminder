import type { FeedItem } from '@/lib/feed';

export function fmtDateTime(d: Date) {
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
}

export function UpdateCard({ item, showAuthor = true, actions }: { item: FeedItem; showAuthor?: boolean; actions?: React.ReactNode }) {
  return (
    <article className="card overflow-hidden" data-testid="update">
      {item.media.length > 0 && (
        <div className={`grid gap-0.5 bg-slate-100 ${item.media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {item.media.map((m) =>
            m.kind === 'VIDEO' ? (
              <video key={m.id} controls preload="metadata" playsInline src={`/api/media/${m.id}`} className="aspect-video w-full bg-black object-contain" />
            ) : (
              <a key={m.id} href={`/api/media/${m.id}`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/${m.id}`} alt="Site photo" loading="lazy" className={`w-full object-cover ${item.media.length === 1 ? 'max-h-96' : 'aspect-square'}`} />
              </a>
            ),
          )}
        </div>
      )}
      <div className="p-4">
        {item.note && <p className="whitespace-pre-wrap text-sm text-slate-800">{item.note}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <time dateTime={item.createdAt.toISOString()}>{fmtDateTime(item.createdAt)}</time>
          {item.phase && <span className="rounded-full bg-slate-100 px-2 py-0.5">{item.phase}</span>}
          {showAuthor && item.author && <span>by {item.author}</span>}
          {actions && <span className="ml-auto">{actions}</span>}
        </div>
      </div>
    </article>
  );
}
