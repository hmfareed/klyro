'use client';

import { useSpace } from '../layout';
import { SpaceSettings } from '@/components/spaces/space/SpaceSettings';

export default function SettingsTab() {
  const { space, applyUpdate } = useSpace();

  return <SpaceSettings space={space} onSaved={applyUpdate} />;
}
