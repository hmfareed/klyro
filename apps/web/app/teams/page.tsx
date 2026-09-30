import { redirect } from 'next/navigation';

export default function TeamsPage() {
  redirect('/u/me?section=teams');
}
