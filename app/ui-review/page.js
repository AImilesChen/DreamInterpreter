import {notFound} from 'next/navigation';
import design from '../../generated/design.json';
import {demoEnabled} from '../../lib/config.mjs';

export const metadata = {title: 'Frontend review', robots: {index: false, follow: false}};
export const dynamic = 'force-dynamic';

export default function Review() {
  if (!demoEnabled) notFound();
  return (
    <main className="review-page wide">
      <a href="/">← Dream Interpreter</a>
      <h1>Frontend review</h1>
      <p>Each link opens a design state with demonstration data.</p>
      <div className="row">
        <a className="button" href="/admin/lexicon">Staff preview</a>
      </div>
      <div className="listing">
        {Object.values(design.routes).map(route => (
          <a key={route.id} href={route.path + '?view=' + route.id + '&fixture=1'}>
            {route.id}<small>{route.path} · {route.name}</small>
          </a>
        ))}
      </div>
    </main>
  );
}
