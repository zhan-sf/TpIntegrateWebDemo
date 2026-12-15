import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import { type Platform } from './api';
import workwx from './images/workwx.png';
import ding from './images/ding.png';
import feishu from './images/feishu.png';
import microsoft from './images/microsoft.png';

const logos = { workwx, ding, feishu, lark: feishu, entra: microsoft };
export function Logo({ platform }: { platform: Platform }) {
  return <img className="logo" src={logos[platform]} alt="" />;
}

type DialogProps = { title: string; children: ReactNode; close: () => void };
export function Dialog({ title, children, close }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label="关闭" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Confirm({
  title,
  children,
  close,
  accept,
  label,
  password,
  danger,
}: DialogProps & {
  accept: (password: string) => void;
  label: string;
  password?: boolean;
  danger?: boolean;
}) {
  const [value, setValue] = useState('');
  return (
    <Dialog title={title} close={close}>
      <form
        onSubmit={e => {
          e.preventDefault();
          close();
          accept(value);
        }}
      >
        <div className="message">{children}</div>
        {password && (
          <input
            autoFocus
            type="password"
            autoComplete="off"
            value={value}
            required
            placeholder="操作人登录密码"
            onChange={e => setValue(e.target.value)}
          />
        )}
        <div className="actions">
          <button type="button" value="cancel" onClick={close}>
            取消
          </button>
          <button className={danger ? 'danger' : 'primary'} value="ok">
            {label}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
