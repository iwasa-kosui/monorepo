import { companyName } from '../domain/company.ts';
import type { Outcome } from '../domain/slot.ts';

type Props = {
  readonly outcome: Outcome;
};

const message = (outcome: Outcome) => {
  switch (outcome.kind) {
    case 'ready':
      return <>レバーを引いて、実在する社名を揃えよう</>;
    case 'spinning':
      return <>ストップを押してリールを止めよう</>;
    case 'hit':
      return (
        <>
          <strong>大当たり！</strong> 株式会社{companyName(outcome.company)}（{outcome.company.business}）
        </>
      );
    case 'miss':
      return <>株式会社{outcome.name}…は、たぶん実在しない</>;
  }
};

export const OutcomeView = ({ outcome }: Props) => (
  <p className={`outcome outcome-${outcome.kind}`} aria-live='polite'>
    {message(outcome)}
  </p>
);
