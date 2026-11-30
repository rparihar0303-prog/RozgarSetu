
import { Link } from 'react-router-dom';

export function Logo() {
  return (
    <Link
      to="/"
      className="flex items-center gap-3"
      aria-label="Rozgar Setu home"
    >
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal text-white shadow-sm">
        <span className="font-display text-xl font-extrabold">
          R
        </span>
      </span>

      <span className="font-display text-lg font-extrabold tracking-tight text-navy">
        Rozgar <span className="text-teal">Setu</span>
      </span>
    </Link>
  );
}
