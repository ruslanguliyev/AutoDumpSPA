import { notFound } from 'next/navigation';

// Any path under a language that no route matches.
export default function CatchAll() {
  notFound();
}
