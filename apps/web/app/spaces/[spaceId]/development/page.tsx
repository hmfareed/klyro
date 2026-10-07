'use client';

import { useSpace } from '../layout';
import { SpaceDevelopmentView } from '@/components/spaces/development/SpaceDevelopmentView';

export default function SpaceDevelopmentTab() {
  const { space } = useSpace();

  return (
    <SpaceDevelopmentView
      spaceId={String(space.id)}
      spaceName={space.name}
    />
  );
}
