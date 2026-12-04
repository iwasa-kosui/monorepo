import type { InstancePluginEventHandlersBody } from '../../api/mastodonClient.ts';
import { describeSkipReason, formatDelay } from './pluginEventOperations.ts';

export type PluginEventHandlersState =
  | Readonly<{ status: 'loaded'; body: InstancePluginEventHandlersBody }>
  | Readonly<{ status: 'failed' }>;

type Props = Readonly<{ state: PluginEventHandlersState }>;

const formatTime = (iso: string): string =>
  new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(iso));

const headerClass = 'text-left font-normal pr-3 py-0.5';
const cellClass = 'pr-3 py-0.5 align-top';

export const PluginEventHandlersPanel = ({ state }: Props) => {
  if (state.status === 'failed') {
    return (
      <p role='alert' class='text-xs text-terracotta dark:text-terracotta-light'>運用状態を読み込めませんでした</p>
    );
  }
  const { handlers, failures } = state.body;
  if (handlers.length === 0 && failures.length === 0) return null;
  return (
    <div class='space-y-3 text-xs text-charcoal dark:text-gray-200'>
      <div class='space-y-1'>
        <p class='text-sm font-medium'>イベントの運用状態</p>
        <div class='overflow-x-auto'>
          <table class='w-full'>
            <thead class='text-charcoal-light dark:text-gray-400'>
              <tr>
                <th class={headerClass}>ハンドラ</th>
                <th class={headerClass}>確定位置</th>
                <th class={headerClass}>遅延</th>
                <th class={headerClass}>連続失敗回数</th>
                <th class={headerClass}>処理状態</th>
              </tr>
            </thead>
            <tbody>
              {handlers.map((handler) => (
                <tr key={handler.name}>
                  <td class={cellClass}>
                    {handler.name}
                    <span class='block text-charcoal-light dark:text-gray-400'>{handler.events.join('、')}</span>
                  </td>
                  <td class={cellClass}>
                    {handler.confirmed === null ? 'カーソルなし' : formatTime(handler.confirmed.occurredAt)}
                  </td>
                  <td class={cellClass}>{handler.delayMs === null ? '-' : formatDelay(handler.delayMs)}</td>
                  <td class={cellClass}>{handler.consecutiveFailures}</td>
                  <td class={cellClass}>
                    {handler.inFlightSince === null
                      ? (handler.hasCursor ? '待機' : '-')
                      : `処理中（${formatTime(handler.inFlightSince)} から）`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div class='space-y-1'>
        <p class='text-sm font-medium'>読み飛ばしの記録</p>
        {failures.length === 0
          ? <p class='text-charcoal-light dark:text-gray-400'>読み飛ばしの記録はありません</p>
          : (
            <div class='overflow-x-auto'>
              <table class='w-full'>
                <thead class='text-charcoal-light dark:text-gray-400'>
                  <tr>
                    <th class={headerClass}>記録日時</th>
                    <th class={headerClass}>ハンドラ</th>
                    <th class={headerClass}>読み飛ばした範囲</th>
                    <th class={headerClass}>理由</th>
                  </tr>
                </thead>
                <tbody>
                  {failures.map((failure) => (
                    <tr key={failure.id}>
                      <td class={cellClass}>{formatTime(failure.recordedAt)}</td>
                      <td class={cellClass}>{failure.handlerName}</td>
                      <td class={cellClass}>
                        {formatTime(failure.skippedFrom.occurredAt)} から {formatTime(failure.skippedTo.occurredAt)}
                        {' '}
                        まで
                      </td>
                      <td class={cellClass}>{describeSkipReason(failure.reason)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
};
