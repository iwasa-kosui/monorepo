// 型だけをここで宣言する。サイト本体は拡張子を省いて import するため、このアプリの設定では型検査できない
declare module '@shore/mount' {
  export const mountShore: (
    elements: Readonly<{
      hero: HTMLElement;
      canvas: HTMLCanvasElement;
      slot: HTMLElement;
      button: HTMLButtonElement;
    }>,
  ) => () => void;
}
declare module '@shore/shrimp' {
  export const SHELL_PATH: string;
  export const EYE_PATH: string;
}
