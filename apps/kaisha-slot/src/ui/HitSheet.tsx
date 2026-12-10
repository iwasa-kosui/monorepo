import { COMPANIES, type Company, companyName } from '../domain/company.ts';
import { blueskyIntentUrl, xIntentUrl } from '../domain/share.ts';
import { COMPLETE_BONUS } from '../domain/slot.ts';
import { canShareWithDevice, COPY_LABELS, useShare } from './useShare.ts';

type Props = {
  readonly company: Company;
  /** 初めてそろえた会社なら、何をしている会社かも出す */
  readonly firstTime: boolean;
  /** この当たりで全社そろった */
  readonly complete: boolean;
  readonly text: string;
  readonly url: string;
  readonly onClose: () => void;
};

/**
 * 当たったときに画面の下に出す。社名と、その場でシェアするボタン。
 * 右上のシェアボタンは目に入りにくいので、当たりの直後はここから共有できるようにする。
 */
export const HitSheet = ({ company, firstTime, complete, text, url, onClose }: Props) => {
  const share = useShare(text, url);
  return (
    <aside
      className={complete ? 'housing hit-sheet hit-sheet-complete' : 'housing hit-sheet'}
      aria-labelledby='hit-sheet-title'
    >
      <button type='button' className='key hit-sheet-close' onClick={onClose}>
        とじる
      </button>
      {complete
        ? (
          <>
            <h2 id='hit-sheet-title' className='hit-sheet-complete-title'>全{COMPANIES.length}社コンプリート</h2>
            <p className='hit-sheet-bonus'>ボーナス {COMPLETE_BONUS}枚</p>
            <p className='hit-sheet-name'>{company.legalName}</p>
          </>
        )
        : (
          <h2 id='hit-sheet-title' className='hit-sheet-name'>
            {company.legalName}
          </h2>
        )}
      {firstTime && (
        <>
          <p className='hit-sheet-business'>{company.business}</p>
          <a className='hit-sheet-site' href={company.url} target='_blank' rel='noreferrer'>
            {companyName(company)}の公式サイト
          </a>
        </>
      )}
      <div className='hit-sheet-actions'>
        {canShareWithDevice(share.data)
          ? (
            <button type='button' className='key key-highlighted hit-sheet-share' onClick={share.shareWithDevice}>
              <span className='key-lamp key-lamp-blink' aria-hidden='true' />
              当たりをシェア
            </button>
          )
          : (
            <>
              <a
                className='key key-highlighted hit-sheet-share'
                href={xIntentUrl(text, url)}
                target='_blank'
                rel='noopener noreferrer'
              >
                <span className='key-lamp key-lamp-blink' aria-hidden='true' />
                X でシェア
              </a>
              <a
                className='key hit-sheet-share'
                href={blueskyIntentUrl(text, url)}
                target='_blank'
                rel='noopener noreferrer'
              >
                Bluesky
              </a>
              <button type='button' className='key hit-sheet-share' onClick={share.copy}>
                {COPY_LABELS[share.copyState]}
              </button>
            </>
          )}
      </div>
    </aside>
  );
};
