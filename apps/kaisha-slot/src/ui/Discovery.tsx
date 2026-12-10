import { type Company, companyName } from '../domain/company.ts';

type Props = {
  readonly company: Company;
  readonly onClose: () => void;
};

/** 初めてそろえた会社だけ、何をしている会社かを出す */
export const Discovery = ({ company, onClose }: Props) => (
  <aside className='discovery' aria-labelledby='discovery-title'>
    <h2 id='discovery-title' className='discovery-name'>
      {company.legalName}
    </h2>
    <p className='discovery-business'>{company.business}</p>
    <p className='discovery-links'>
      <a href={company.url} target='_blank' rel='noreferrer'>
        {companyName(company)}の公式サイト
      </a>
      <button type='button' className='discovery-close' onClick={onClose}>
        とじる
      </button>
    </p>
  </aside>
);
