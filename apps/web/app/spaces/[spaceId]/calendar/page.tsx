'use client';

import { useSpace } from '../layout';
import { CalendarView } from '@/components/spaces/space/CalendarView';

export default function CalendarTab() {
  const { space, openItem } = useSpace();

  return <CalendarView spaceId={String(space.id)} onOpenItem={openItem} />;
}
