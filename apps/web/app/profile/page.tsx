import { redirect } from 'next/navigation';

export default function ProfileIndex() {
  redirect('/u/me');
}
