'use client';

import { useSpace } from '../layout';
import { SpaceList } from '@/components/spaces/space/SpaceList';

export default function ListTab() {
  const { space, members, openItem, reload } = useSpace();

  return (
    <SpaceList
      spaceId={String(space.id)}
      spaceName={space.name}
      members={members}
      onOpenItem={openItem}
      onChanged={reload}
    />
  );
}
