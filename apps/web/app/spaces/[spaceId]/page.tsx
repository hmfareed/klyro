'use client';

import { useSpace } from './layout';
import { SpaceOverview } from '@/components/spaces/space/SpaceOverview';

export default function OverviewTab() {
  const { space, openItem, members } = useSpace();

  return (
    <SpaceOverview
      space={space}
      onOpenItem={openItem}
      members={members}
    />
  );
}
