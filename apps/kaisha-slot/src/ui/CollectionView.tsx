import type { Company } from '../domain/company.ts';
import { COMPANIES, companyName } from '../domain/company.ts';

type Props = {
  readonly collected: ReadonlySet<Company>;
};

export const CollectionView = ({ collected }: Props) => (
  <section className='collection' aria-labelledby='collection-title'>
    <h2 id='collection-title'>
      社名図鑑 {collected.size} / {COMPANIES.length}
    </h2>
    <ul>
      {COMPANIES.map((company) => {
        const name = companyName(company);
        return collected.has(company)
          ? (
            <li key={name} className='found'>
              <span className='name'>{name}</span>
              <span className='business'>{company.business}</span>
            </li>
          )
          : (
            <li key={name}>
              <span className='name'>{'？'.repeat(name.length)}</span>
              <span className='business'>{company.business}</span>
            </li>
          );
      })}
    </ul>
  </section>
);
