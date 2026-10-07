'use client';

import { useSpace } from '../layout';
import { RoadmapView } from '@/components/workspace/RoadmapView';

export default function RoadmapTab() {
  const { space } = useSpace();

  return (
    <div className="p-4 sm:p-6">
      <RoadmapView currentProject={space as any} projects={[space] as any[]} />
    </div>
  );
}
