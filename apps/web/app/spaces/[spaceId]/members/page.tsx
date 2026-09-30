'use client';

import { useSpace } from '../layout';
import { MembersView } from '@/components/spaces/space/MembersView';

export default function MembersTab() {
  const { space } = useSpace();

  return <MembersView spaceId={String(space.id)} spaceName={space.name} />;
}
