import { useCallback, useRef } from 'react';

import { createSlotScene, type SlotScene, type SlotSceneOptions } from '../scene/slotScene.ts';

type SlotSceneHandle = Omit<SlotScene, 'dispose'> & {
  /** canvas 要素の ref に渡す。付いたときにシーンを作り、外れたときに片付ける。 */
  readonly attach: (canvas: HTMLCanvasElement) => () => void;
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
  const spin = useCallback<SlotScene['spin']>(() => sceneRef.current?.spin(), []);
  const stop = useCallback<SlotScene['stop']>((reel) => sceneRef.current?.stop(reel), []);
  const show = useCallback<SlotScene['show']>((view) => sceneRef.current?.show(view), []);
  const pick = useCallback<SlotScene['pick']>((x, y) => sceneRef.current?.pick(x, y), []);
  const slam = useCallback<SlotScene['slam']>((count) => sceneRef.current?.slam(count), []);

  return { attach, spin, stop, show, pick, slam };
};
