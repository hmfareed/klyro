'use client';

import { useSpace } from '../layout';
import { FilesView } from '@/components/spaces/space/FilesView';

export default function FilesTab() {
  const { space, openItem } = useSpace();

  return (
    <FilesView
      spaceId={String(space.id)}
      spaceName={space.name}
      onOpenItem={openItem}
    />
  );
}
