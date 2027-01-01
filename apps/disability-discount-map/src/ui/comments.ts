import { Comment, COMMENT_MAX_LENGTH, type CommentInput } from '../domain/comment.ts';
import type { Place } from '../domain/place.ts';

/** コメントの読み書き。テストや画面ごとに差し替えられるよう、外から渡す */
export type CommentApi = Readonly<{
  list: (placeId: string) => Promise<readonly Comment[]>;
  post: (input: CommentInput) => Promise<Comment>;
  report: (id: string) => Promise<void>;
}>;

let seq = 0;

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<{ className: string; text: string }> = {},
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.text !== undefined) node.textContent = props.text;
  return node;
};

const status = (className: string): HTMLElement => {
  const node = el('p', { className });
  node.setAttribute('role', 'status');
  return node;
};

export const formatCommentDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('ja-JP', { dateStyle: 'long' });
};

/** 入力を確かめる。誤りは利用者に分かる言葉にする */
export const parseCommentForm = (
  raw: string,
  placeId: string,
): Readonly<{ ok: true; input: CommentInput }> | Readonly<{ ok: false; error: string }> => {
  const parsed = Comment.parseInput({ placeId, body: raw });
  if (parsed.success) return { ok: true, input: parsed.data };
  const issue = parsed.error.issues[0];
  const error = issue?.message === 'URL は書けません'
    ? 'URL は書けません'
    : issue?.code === 'too_big'
    ? `${COMMENT_MAX_LENGTH}文字までにしてください`
    : issue?.code === 'too_small'
    ? 'コメントを書いてください'
    : 'この場所にはコメントできません';
  return { ok: false, error };
};

const commentItem = (comment: Comment, api: CommentApi): HTMLLIElement => {
  const li = el('li', { className: 'popup-comment' });
  li.append(el('p', { className: 'popup-comment-body', text: comment.body }));
  const meta = el('div', { className: 'popup-comment-meta' });
  const time = el('time', { text: formatCommentDate(comment.createdAt) });
  time.dateTime = comment.createdAt;
  const result = el('span', { className: 'popup-status' });
  result.setAttribute('role', 'status');
  const report = el('button', { className: 'popup-button popup-button-quiet popup-button-small', text: '通報' });
  report.type = 'button';
  report.setAttribute('aria-label', `${formatCommentDate(comment.createdAt)}のコメントを間違い・不適切として通報`);
  report.addEventListener('click', () => {
    if (!window.confirm('このコメントを通報しますか？ 何人かに通報されると表示されなくなります。')) return;
    report.disabled = true;
    api.report(comment.id).then(
      () => {
        result.textContent = '通報しました';
      },
      (e: unknown) => {
        report.disabled = false;
        result.textContent = e instanceof Error ? e.message : '通報できませんでした';
      },
    );
  });
  meta.append(time, report, result);
  li.append(meta);
  return li;
};

/**
 * 場所の詳細の下に出すコメント欄。開いたときにその場所のコメントを読み、その場でコメントもできる。
 * 利用者が書いた文はそのまま innerHTML に入れず、textContent で組み立てる
 */
export const commentSection = (place: Place, api: CommentApi): HTMLElement => {
  const id = `popup-comments-${++seq}`;
  const root = el('section', { className: 'popup-group popup-comments' });
  root.setAttribute('aria-labelledby', `${id}-title`);
  const title = el('h3', { className: 'popup-group-title', text: '利用者のコメント（未確認）' });
  title.id = `${id}-title`;
  const loading = status('popup-comments-status');
  loading.textContent = 'コメントを読み込んでいます';
  const list = el('ul', { className: 'popup-comment-list' });

  const form = el('form', { className: 'popup-comment-form' });
  form.hidden = true;
  const label = el('label', { className: 'popup-comment-label', text: 'この場所についてコメントする' });
  label.htmlFor = `${id}-input`;
  const input = el('textarea', { className: 'popup-comment-input' });
  input.id = `${id}-input`;
  input.rows = 3;
  input.maxLength = COMMENT_MAX_LENGTH;
  input.placeholder = '例: 手帳を見せると、本人と介助者1名が無料でした（2026年12月）';
  input.setAttribute('aria-describedby', `${id}-hint`);
  // 地図のキー操作（+ − で拡大縮小など）に入力を取られないようにする
  input.addEventListener('keydown', (e) => e.stopPropagation());
  const hint = el('p', {
    className: 'popup-comment-hint',
    text: '個人名や連絡先、URL は書けません。コメントは誰でも見られ、通報が重なると表示されなくなります。',
  });
  const privacy = el('a', { text: 'プライバシーポリシー' });
  privacy.href = '/privacy/';
  hint.append(' ', privacy);
  hint.id = `${id}-hint`;
  const submit = el('button', { className: 'popup-button', text: 'コメントする' });
  submit.type = 'submit';
  const result = el('span', { className: 'popup-status' });
  result.setAttribute('role', 'status');
  const actions = el('div', { className: 'popup-comment-actions' });
  actions.append(submit, result);
  form.append(label, input, hint, actions);

  const showEmpty = () => {
    loading.textContent = list.childElementCount === 0 ? 'まだコメントはありません' : '';
    loading.hidden = list.childElementCount > 0;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const parsed = parseCommentForm(input.value, place.id);
    if (!parsed.ok) {
      result.textContent = parsed.error;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    submit.disabled = true;
    result.textContent = '送信中…';
    api.post(parsed.input).then(
      (comment) => {
        list.prepend(commentItem(comment, api));
        input.value = '';
        result.textContent = 'コメントしました';
        showEmpty();
      },
      (err: unknown) => {
        result.textContent = err instanceof Error ? err.message : 'コメントできませんでした';
      },
    ).finally(() => {
      submit.disabled = false;
    });
  });

  api.list(place.id).then(
    (comments) => {
      list.replaceChildren(...comments.map((c) => commentItem(c, api)));
      form.hidden = false;
      showEmpty();
    },
    () => {
      loading.textContent = 'コメントを読み込めませんでした';
    },
  );

  root.append(title, loading, list, form);
  return root;
};
