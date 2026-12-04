import type { InstancePluginEventHandlersBody } from '../../api/mastodonClient.ts';
import { describeSkipReason, formatDelay, pluginEventOperationTexts as texts } from './pluginEventOperations.ts';

export type PluginEventHandlersState =
  | Readonly<{ status: 'loaded'; body: InstancePluginEventHandlersBody }>
  | Readonly<{ status: 'failed' }>;

type Props = Readonly<{ state: PluginEventHandlersState }>;

const formatTime = (iso: string): string =>
  new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(iso)).replace(
    ' ',
    '\u00a0',
  );

const headerClass = 'text-left font-normal pr-3 py-0.5 whitespace-nowrap';
const cellClass = 'pr-3 py-0.5 align-top';
const nowrapCellClass = 'pr-3 py-0.5 align-top whitespace-nowrap';

export const PluginEventHandlersPanel = ({ state }: Props) => {
  if (state.status === 'failed') {
    return <p role='alert' class='text-xs text-terracotta dark:text-terracotta-light'>{texts.loadFailed}</p>;
  }
  const { handlers, failures } = state.body;
  if (handlers.length === 0 && failures.length === 0) return null;
  return (
    <div class='space-y-3 text-xs text-charcoal dark:text-gray-200'>
      <div class='space-y-1'>
        <p class='text-sm font-medium'>{texts.operationsHeading}</p>
        <div class='overflow-x-auto'>
          <table class='w-full'>
            <thead class='text-charcoal-light dark:text-gray-400'>
              <tr>
                <th class={headerClass}>{texts.handlerColumns.handler}</th>
                <th class={headerClass}>{texts.handlerColumns.confirmed}</th>
                <th class={headerClass}>{texts.handlerColumns.delay}</th>
                <th class={headerClass}>{texts.handlerColumns.consecutiveFailures}</th>
                <th class={headerClass}>{texts.handlerColumns.status}</th>
              </tr>
            </thead>
            <tbody>
              {handlers.map((handler) => (
                <tr key={handler.name}>
                  <td class={cellClass}>
                    <span class='whitespace-nowrap'>{handler.name}</span>
                    <span class='block text-charcoal-light dark:text-gray-400'>{handler.events.join('、')}</span>
                  </td>
                  <td class={nowrapCellClass}>
                    {handler.confirmed === null ? texts.beforeDelivery : formatTime(handler.confirmed.occurredAt)}
                  </td>
                  <td class={nowrapCellClass}>
                    {handler.delayMs === null ? texts.none : formatDelay(handler.delayMs)}
                  </td>
                  <td class={nowrapCellClass}>{handler.consecutiveFailures}</td>
                  <td class={cellClass}>
                    {handler.inFlightSince === null
                      ? (handler.hasCursor ? texts.waiting : texts.none)
                      : texts.inFlight(formatTime(handler.inFlightSince))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div class='space-y-1'>
        <p class='text-sm font-medium'>{texts.skipsHeading}</p>
        {failures.length === 0
          ? <p class='text-charcoal-light dark:text-gray-400'>{texts.noSkips}</p>
          : (
            <div class='overflow-x-auto'>
              <table class='w-full'>
                <thead class='text-charcoal-light dark:text-gray-400'>
                  <tr>
                    <th class={headerClass}>{texts.skipColumns.recordedAt}</th>
                    <th class={headerClass}>{texts.skipColumns.handler}</th>
                    <th class={headerClass}>{texts.skipColumns.range}</th>
                    <th class={headerClass}>{texts.skipColumns.reason}</th>
                  </tr>
                </thead>
                <tbody>
                  {failures.map((failure) => (
                    <tr key={failure.id}>
                      <td class={nowrapCellClass}>{formatTime(failure.recordedAt)}</td>
                      <td class={nowrapCellClass}>{failure.handlerName}</td>
                      <td class={cellClass}>
                        {texts.skipRange(
                          formatTime(failure.skippedFrom.occurredAt),
                          formatTime(failure.skippedTo.occurredAt),
                        )}
                      </td>
                      <td class={nowrapCellClass}>{describeSkipReason(failure.reason)}</td>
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
