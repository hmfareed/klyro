import { redirect } from 'next/navigation';

export default function PeoplePage() {
  redirect('/u/me?section=people');
}
