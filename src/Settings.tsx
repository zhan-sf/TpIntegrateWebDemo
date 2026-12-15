import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowsClockwise, Gear, ArrowSquareOut } from '@phosphor-icons/react';
import { names, type Platform, type Actions, type Integration } from './api';
import { Confirm } from './ui';

const guide = {
  workwx: '在企业微信管理后台创建自建应用，配置可见范围、可信域名和可信 IP。',
  ding: '在钉钉开放平台创建企业内部应用，开通通讯录读取权限，设置可见范围并发布版本。',
  feishu: '创建飞书企业自建应用并开通通讯录、用户 ID 和部门读取权限。同步审批还需要三方审批权限。',
  lark: '创建 Lark 企业自建应用并开通通讯录、用户 ID 和部门读取权限。同步审批还需要三方审批权限。',
  entra: '请在 SDM 配置应用凭据，由租户管理员授权目录读取权限。留空 Group ID 将同步整个租户。',
};

function WorkWx({ org, api, run, refresh }: Actions) {
  const [url, setUrl] = useState('');
  const [submitted, setSubmitted] = useState(org.workWxPending);
  const requestCode = () =>
    run(async () => {
      setUrl('');
      const data = await api<{ url: string }>('/authorization/workwx');
      if (new URL(data.url).protocol !== 'https:') throw Error('无效的企微授权链接');
      setUrl(data.url);
    });
  useEffect(() => {
    if (!submitted) requestCode();
  }, []);
  if (submitted)
    return (
      <section className="scan">
        <Gear size={60} weight="duotone" />
        <h2>应用开发中</h2>
        <p>授权申请已提交，请联系对接顾问完成通讯录授权。</p>
        <button onClick={() => run(() => refresh())}>刷新开通状态</button>
      </section>
    );
  return (
    <section className="scan">
      <h2>将应用安装到企业微信工作台</h2>
      <p>请企业微信管理员扫码并完成授权</p>
      <div className="qr">
        {url ? <QRCodeSVG value={url} size={200} marginSize={4} title="企业微信授权二维码" /> : '等待获取二维码'}
      </div>
      <button type="button" className="link" onClick={requestCode}>
        <ArrowsClockwise />
        刷新二维码
      </button>
      <div>
        <button
          className="primary"
          onClick={() =>
            run(async () => {
              await api('/workwx/apply', {});
              setSubmitted(true);
            })
          }
        >
          已扫码，确认申请
        </button>
      </div>
    </section>
  );
}

function Links({ org, platform, run }: Actions & { platform: Platform }) {
  const [copied, copy] = useState(false);
  const [destination, setDestination] = useState('');
  const [chat, setChat] = useState(false);
  const site = org.webUrl?.replace(/\/+$/, '');
  const entry = platform === 'ding' ? 'workdd' : platform === 'workwx' ? 'workwx' : 'feishu';
  const home = site ? site + '/auth/' + entry + '?p=' + org.id : '';
  const [link, setLink] = useState(home);
  return (
    <details className="guide">
      <summary>接入说明与应用链接</summary>
      <p>{guide[platform]}</p>
      <div className="grid">
        <label>
          应用首页
          <input value={home} readOnly placeholder="请先配置 WebUrl" />
        </label>
        <label>
          应用内链接
          <input
            type="url"
            value={destination}
            placeholder="粘贴应用或视图链接"
            onChange={e => setDestination(e.target.value)}
          />
        </label>
      </div>
      {platform === 'workwx' && (
        <label className="check">
          <input type="checkbox" checked={chat} onChange={e => setChat(e.target.checked)} />
          生成聊天工具栏链接，视图需配置 external_userid 和 chat_id 参数
        </label>
      )}
      <label>
        生成的链接
        <input value={link} readOnly onFocus={e => e.target.select()} />
      </label>
      <div className="actions">
        <button
          type="button"
          disabled={!home}
          onClick={() =>
            run(async () => {
              copy(false);
              if (!destination.trim()) return setLink(home);
              const url = new URL(destination.trim());
              if (!['https:', 'http:'].includes(url.protocol)) throw Error('请输入有效的应用链接');
              const base = chat ? site + '/auth/chatTools?p=' + org.id : home;
              setLink(
                base +
                  '&url=' +
                  encodeURIComponent(
                    chat ? destination.split('?')[0] : platform === 'ding' ? url.pathname : destination,
                  ),
              );
            })
          }
        >
          生成链接
        </button>
        <button
          type="button"
          disabled={!link}
          onClick={() =>
            run(async () => {
              if (!navigator.clipboard) throw Error('请选择上方链接手动复制');
              await navigator.clipboard.writeText(link);
              copy(true);
            })
          }
        >
          {copied ? '已复制' : '复制链接'}
        </button>
      </div>
    </details>
  );
}

export function Settings(props: Actions & { platform: Platform }) {
  const { org, platform, api, refresh, run } = props;
  const [confirm, show] = useState(false);
  const [consent, setConsent] = useState('');
  const [manual, setManual] = useState(false);
  const a = org.app;
  const wx = platform === 'workwx',
    dd = platform === 'ding',
    ms = platform === 'entra',
    fs = !wx && !dd && !ms;
  const cloudWx = wx && !org.isPrivate && !a;
  if (cloudWx && !manual)
    return (
      <>
        <WorkWx {...props} />
        {!org.workWxPending && (
          <div className="center">
            <button className="link" onClick={() => setManual(true)}>
              已有自建应用，手动配置
            </button>
          </div>
        )}
      </>
    );
  const field = (name: keyof Integration | 'newSecret' | 'newPassword', label: string, hint = '') => {
    const secret = name === 'newSecret' || name === 'newPassword';
    return (
      <label>
        {label}
        <input
          name={name}
          defaultValue={secret ? '' : String(a?.[name] ?? '')}
          type={secret ? 'password' : 'text'}
          placeholder={hint}
          autoComplete={secret ? 'new-password' : 'off'}
        />
      </label>
    );
  };
  const flag = (name: keyof Integration | 'reset', label: string) => (
    <label className="check">
      <input
        type="checkbox"
        name={name}
        defaultChecked={name !== 'reset' && Boolean(a?.[name] ?? name === 'sidebar')}
      />
      {label}
    </label>
  );
  return (
    <>
      {cloudWx && (
        <button className="link" onClick={() => setManual(false)}>
          返回扫码授权
        </button>
      )}
      {ms ? (
        <section className="step">
          <p>{guide.entra}</p>
          {consent ? (
            <a href={consent} target="_blank" rel="noopener noreferrer">
              前往授权 <ArrowSquareOut />
            </a>
          ) : (
            <button
              className="link"
              onClick={() =>
                run(async () => {
                  const { appId, redirectUri } = await api<{ appId: string; redirectUri: string }>(
                    '/authorization/entra',
                  );
                  const state = crypto.randomUUID();
                  sessionStorage.setItem('entra-consent', state);
                  setConsent(
                    'https://login.microsoftonline.com/organizations/adminconsent?' +
                      new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, state }),
                  );
                })
              }
            >
              获取授权链接
            </button>
          )}
        </section>
      ) : (
        <Links {...props} />
      )}
      <form
        id="config"
        autoComplete="off"
        onSubmit={e => {
          e.preventDefault();
          const form = e.currentTarget;
          const payload: Record<string, string | boolean | number> = {
            platform,
            enabled: true,
            delegated: !!a?.delegated,
          };
          for (const input of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')) {
            payload[input.name] =
              input instanceof HTMLInputElement && input.type === 'checkbox'
                ? input.checked
                : input.name === 'clientMode'
                  ? Number(input.value)
                  : input.value.trim();
          }
          if (payload.reset) payload.newPassword = '';
          else if (!payload.newPassword) delete payload.newPassword;
          delete payload.reset;
          run(async () => {
            await api('/save', payload);
            await refresh();
          }, '设置已保存，可在通讯录同步中预检');
        }}
      >
        <section className="step">
          <h2>对接信息</h2>
          {a?.delegated ? (
            <p>
              企微代开发应用已授权，企业 ID 为 {a.corpId}，Agent ID 为 {a.agentId}。
            </p>
          ) : (
            <div className="grid">
              {!fs && field('corpId', ms ? '租户 ID（Tenant ID）' : '企业 ID（Corp ID）')}
              {ms && field('groupId', '同步范围（Group ID）', '留空同步整个租户')}
              {!ms && !wx && field('appId', dd ? 'AppKey' : 'App ID')}
              {(wx || dd) && field('agentId', 'Agent ID')}
              {!ms &&
                field(
                  'newSecret',
                  wx ? 'Secret' : 'App Secret',
                  a?.hasSecret ? '已保存，留空保持不变' : '请输入应用密钥',
                )}
            </div>
          )}
          {flag('isProxy', '使用组织网络代理')}
        </section>
        <section className="step">
          <h2>登录与同步</h2>
          {ms ? flag('onlyLogin', '将 Microsoft Entra 设为已绑定成员的唯一登录方式') : flag('scan', '启用扫码登录')}
          {(wx || dd) && flag('syncRoot', '同步根部门')}
          <div className="grid">
            {wx && (
              <>
                {field('numberField', '工号映射', '自定义字段名或 workxeixinapp-userid')}
                <label>
                  标签映射
                  <select name="tagField" defaultValue={a?.tagField || ''}>
                    <option value="">不同步标签</option>
                    <option value="Job">职位</option>
                    <option value="Organize">组织角色</option>
                  </select>
                </label>
              </>
            )}
            {!ms && (
              <>
                {field('customName', '登录显示名称', names[platform])}
                {field('icon', '登录图标地址')}
              </>
            )}
            {field(
              'newPassword',
              '新账号初始密码',
              a?.hasPassword ? '已设置，留空保持不变' : '可选，8–20 位字母和数字',
            )}
          </div>
          {a?.hasPassword && flag('reset', '清除已设置的初始密码')}
        </section>
        {!ms && (
          <section className="step">
            <h2>应用设置</h2>
            {wx ? (
              flag('quickApprove', '允许快捷审批')
            ) : (
              <>
                {flag('sidebar', '在侧边栏打开链接')}
                {flag('todo', '同步流程待办')}
              </>
            )}
            {dd && (
              <>
                {flag('robot', '使用机器人推送')}
                {flag('useNewTodo', '使用新版待办接口')}
                <div className="grid">
                  {field('robotCode', 'Robot Code')}
                  <label>
                    客户端工作模式
                    <select name="clientMode" defaultValue={a?.clientMode || 1}>
                      <option value="1">钉钉内打开</option>
                      <option value="2">独立窗口</option>
                    </select>
                  </label>
                </div>
              </>
            )}
            {fs && field('approvalName', '审批中心名称', '启用待办同步时必填')}
          </section>
        )}
        <div className="row footer">
          <div>
            {a && (
              <button type="button" className="link red" id="close" onClick={() => show(true)}>
                {a.enabled ? '关闭集成' : '清除集成数据'}
              </button>
            )}
          </div>
          <button className="primary">{a?.enabled ? '保存设置' : '验证并启用'}</button>
        </div>
      </form>
      {confirm && a && (
        <Confirm
          title={a.enabled ? '关闭集成' : '清除集成数据'}
          danger
          password={!a.enabled}
          close={() => show(false)}
          label={a.enabled ? '确认关闭' : '确认清除'}
          accept={password =>
            run(async () => {
              await api(a.enabled ? '/disable' : '/clear', a.enabled ? {} : { password });
              await refresh();
            })
          }
        >
          {a.enabled
            ? '关闭后将停止该平台的登录与同步，保留配置及绑定。'
            : '将清除配置、成员及部门映射。组织中的成员和部门会保留。'}
        </Confirm>
      )}
    </>
  );
}
