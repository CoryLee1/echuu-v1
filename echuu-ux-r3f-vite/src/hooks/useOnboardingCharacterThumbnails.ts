import { useEffect, useState } from 'react';
import type { CharacterItem } from '../components/lab/domain/types';
import { requestCharacterThumbnail } from '../components/lab/library/AssetThumbnailService';
import type { OnboardingCharacter } from '../data/onboarding';

/** 为 onboarding 角色批量生成 Oshi Stage 同款 VRM 缩略图。 */
export function useOnboardingCharacterThumbnails(characters: OnboardingCharacter[]) {
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;

    characters.forEach((character) => {
      const item: CharacterItem = {
        id: character.id,
        name: character.name,
        url: character.vrmUrl,
      };

      setLoading((prev) => ({ ...prev, [character.id]: true }));

      void requestCharacterThumbnail(item)
        .then((url) => {
          if (cancelled || !url) return;
          setThumbnails((prev) => ({ ...prev, [character.id]: url }));
        })
        .finally(() => {
          if (cancelled) return;
          setLoading((prev) => ({ ...prev, [character.id]: false }));
        });
    });

    return () => {
      cancelled = true;
    };
  }, [characters]);

  return { thumbnails, loading };
}
