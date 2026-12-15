import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { House, CaretLeft, CircleNotch } from '@phosphor-icons/react';
import { client, names, type Organization, type Platform, type Session, type Tab } from './api';
import { Dialog, Logo } from './ui';
import { Settings } from './Settings';
import { Sync } from './Sync';
import { PendingItems, Records } from './Records';
import './style.css';

const tabs = {
  settings: '对接设置',
  sync: '通讯录同步',
  relations: '绑定关系',
  pending: '待处理事项',
  history: '操作记录',
};
const initialProject = new URLSearchParams(location.search).get('projectId') || '';

function App() {
  const [session, setSession] = useState<Session>();
  const [org, setOrg] = useState<Organization>();
  const [platform, choose] = useState<Platform>();
  const [login, setLogin] = useState(Boolean(initialProject));
  const [tab, switchTo] = useState<Tab>('settings');
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState('');
  const [error, fail] = useState('');
  const locked = useRef(false);
  const [version, reload] = useState(0);

  async function run(job: () => Promise<void>, success = '') {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    fail('');
    notify('');
    try {
      await job();
      notify(success);
    } catch (err) {
      fail(err instanceof Error ? err.message : '操作失败');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function load(credentials: Session, next: Tab = 'settings', selected?: Platform) {
    const result = await client(credentials)<Organization>();
    setSession(credentials);
    setOrg(result);
    choose(result.app?.platform || (result.workWxPending ? 'workwx' : selected));
    switchTo(result.app ? next : 'settings');
    reload(v => v + 1);
    setLogin(false);
  }

  const count = org?.pending ? org.pending.members.length + org.pending.departments.length : 0;
  const actions = session && org && { org, run, api: client(session), refresh: (next?: Tab) => load(session, next) };
  const closeLogin = () => {
    if (!busy) {
      setLogin(false);
      choose(undefined);
      fail('');
    }
  };
  const connect = () => {
    setSession(undefined);
    setOrg(undefined);
    choose(undefined);
    setLogin(true);
    notify('');
    fail('');
  };

  return (
    <>
      <header>
        <div className="brand">
          {org?.webUrl && /^https?:\/\//.test(org.webUrl) ? (
            <a
              className="home"
              title="返回组织管理"
              href={org.webUrl.replace(/\/+$/, '') + '/admin/platformintegration/' + org.id}
            >
              <House weight="fill" />
            </a>
          ) : (
            <span className="home">
              <House weight="fill" />
            </span>
          )}
          组织管理
        </div>
        <div className="inline" id={org ? 'session' : undefined}>
          {org && <span className="company">{org.name}</span>}
          <button disabled={busy} className="link" onClick={connect}>
            {org ? '切换组织' : '连接组织'}
          </button>
        </div>
      </header>
      <main aria-busy={busy}>
        {!login && (error || notice) && (
          <div role="status" className={error ? 'error' : 'success'}>
            {error || notice}
          </div>
        )}
        {!platform || !actions ? (
          <section className="platforms">
            <h1>企业身份集成</h1>
            <p>从第三方同步通讯录，只能集成一个平台</p>
            {(Object.keys(names) as Platform[]).map(key => (
              <button
                key={key}
                className="platform"
                data-p={key}
                disabled={busy}
                onClick={() => {
                  choose(key);
                  if (!org) setLogin(true);
                }}
              >
                <Logo platform={key} />
                {names[key]}
                <span>集成</span>
              </button>
            ))}
          </section>
        ) : (
          <section className="workspace">
            <div className="inline">
              {!org?.app && !org?.workWxPending && (
                <button
                  className="icon"
                  disabled={busy}
                  aria-label="返回平台列表"
                  onClick={() => {
                    choose(undefined);
                    fail('');
                    notify('');
                  }}
                >
                  <CaretLeft size={18} />
                </button>
              )}
              <Logo platform={platform} />
              <h1>{names[platform]}集成</h1>
              {org?.app && (
                <span className={org.app.enabled ? 'enabled' : 'muted'}>{org.app.enabled ? '已启用' : '已关闭'}</span>
              )}
            </div>
            {org?.app && (
              <nav>
                {(Object.keys(tabs) as Tab[]).map(key => (
                  <button
                    key={key}
                    data-tab={key}
                    aria-current={key === tab ? 'page' : undefined}
                    disabled={busy || (!org.app?.enabled && key === 'sync')}
                    onClick={() => {
                      fail('');
                      notify('');
                      if (key === 'pending') run(() => actions.refresh(key));
                      else switchTo(key);
                    }}
                  >
                    {tabs[key]}
                    {key === 'pending' && count > 0 && <b>{count}</b>}
                  </button>
                ))}
              </nav>
            )}
            <fieldset id="content" disabled={busy} key={version}>
              {tab === 'settings' && <Settings {...actions} platform={platform} />}
              {tab === 'sync' && <Sync {...actions} />}
              {tab === 'pending' && <PendingItems {...actions} />}
              {(tab === 'relations' || tab === 'history') && <Records {...actions} tab={tab} key={tab} />}
            </fieldset>
          </section>
        )}
      </main>
      {login && (
        <Dialog title="连接组织" close={closeLogin}>
          <form
            id="connect"
            autoComplete="off"
            onSubmit={e => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const project = String(data.get('project')).trim();
              const pass = String(data.get('pass')).trim();
              run(async () => {
                if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(project) || !pass)
                  throw Error('请输入完整的组织 ID 和 PassId');
                await load({ project, pass }, 'settings', platform);
              });
            }}
          >
            <label>
              组织 ID
              <input
                name="project"
                required
                autoFocus={!initialProject}
                defaultValue={initialProject}
                placeholder="输入组织 ID"
              />
            </label>
            <label>
              PassId
              <input
                name="pass"
                type="password"
                autoFocus={!!initialProject}
                autoComplete="off"
                required
                placeholder="输入当前登录凭证"
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button className="primary" disabled={busy}>
                {busy ? '连接中…' : '连接组织'}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {busy && !login && (
        <div className="busy" role="status">
          <CircleNotch size={18} />
          正在处理…
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
