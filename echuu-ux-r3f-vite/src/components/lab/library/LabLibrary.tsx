import { CameraLibrary } from './CameraLibrary';
import { CharacterLibrary } from './CharacterLibrary';
import { HdrLibrary } from './HdrLibrary';
import { LibraryTabs } from './LibraryTabs';
import { MotionLibrary } from './MotionLibrary';

export function LabLibrary() {
  return (
    <LibraryTabs
      character={<CharacterLibrary />}
      motion={<MotionLibrary />}
      camera={<CameraLibrary />}
      hdr={<HdrLibrary />}
    />
  );
}
