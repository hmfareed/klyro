'use client';

import { useSpace } from '../layout';
import { BoardView } from '@/components/spaces/space/BoardView';

export default function BoardTab() {
  const { space, members, openItem, reload } = useSpace();

  return (
    <BoardView
      spaceId={String(space.id)}
      members={members}
      onOpenItem={openItem}
      onChanged={reload}
    />
  );
}
