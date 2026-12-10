import { useCallback, useRef } from 'react';

import { createSlotScene, type Mood, type ReelId, type SlotScene, type SlotSceneOptions } from '../scene/slotScene.ts';

type SlotSceneHandle = {
  /** canvas 要素の ref に渡す。付いたときにシーンを作り、外れたときに片付ける。 */
  readonly attach: (canvas: HTMLCanvasElement) => () => void;
  readonly spin: () => void;
  readonly stop: (reel: ReelId) => void;
  readonly setMood: (mood: Mood) => void;
};

/** options は初回に渡したものだけを使う。変わらない値を渡すこと。 */
export const useSlotScene = (options: SlotSceneOptions): SlotSceneHandle => {
  const sceneRef = useRef<SlotScene | null>(null);
  const optionsRef = useRef(options);

  const attach = useCallback((canvas: HTMLCanvasElement) => {
    const scene = createSlotScene(canvas, optionsRef.current);
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);
  const spin = useCallback(() => sceneRef.current?.spin(), []);
  const stop = useCallback((reel: ReelId) => sceneRef.current?.stop(reel), []);
  const setMood = useCallback((mood: Mood) => sceneRef.current?.setMood(mood), []);

  return { attach, spin, stop, setMood };
};
