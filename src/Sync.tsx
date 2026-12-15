import { useMemo, useState } from 'react';
import { names, type Actions, type Entry } from './api';
import { Confirm, Dialog, Logo } from './ui';
import {
  buildTree,
  initialSelection,
  requiredSeats,
  selectBranch,
  toggle,
  type Department,
  type Match,
  type Selection,
} from './selection';

interface Preview {
  plan: {
    revision: string;
    departments: Department[];
    matches: Match[];
    departures: Entry[];
    removedDepartments: Entry[];
    stale: Entry[];
    license: { isPrivate: boolean; isPlatform: boolean; standardMode: boolean; useContacts: boolean };
  };
  available: { accountId: string; fullname: string }[];
  existingDepartments: string[];
  seats?: number;
}

function Summary({ title, items }: { title: string; items: Entry[] }) {
  if (!items.length) return null;
  return (
    <details className="summary">
      <summary>
        {title} · {items.length}
      </summary>
      <p>{items.map(x => x.name + ' (' + x.id + ')').join('、')}</p>
    </details>
  );
}

export function Sync({ api, run, org, refresh }: Actions) {
  const platform = org.app!.platform;
  const [skip, setSkip] = useState(platform === 'entra');
  const [preview, show] = useState<Preview>();
  const [selection, select] = useState<Selection>({ units: new Set(), people: new Set() });
  const [bindings, bind] = useState(new Map<string, string>());
  const [dirty, setDirty] = useState(false);
  const [target, match] = useState<string>();
  const [query, search] = useState('');
  const [keyword, filter] = useState('');
  const [page, move] = useState(0);
  const [confirm, ask] = useState(false);
  const departments = preview?.plan.departments || [];
  const tree = useMemo(() => buildTree(departments), [departments]);
  const request = { skipDepartments: skip, bindings: Object.fromEntries(bindings) };
  function read() {
    run(async () => {
      const data = await api<Preview>('/preview', request);
      select(initialSelection(data.plan.departments, data.plan.matches, preview ? selection : undefined));
      show(data);
      setDirty(false);
      filter('');
      move(0);
    });
  }
  if (!preview)
    return (
      <section className="start">
        <Logo platform={platform} />
        <h2>从{names[platform]}同步通讯录</h2>
        <p>先预览再选择同步范围。离职和部门删除需同步后单独确认。</p>
        {platform !== 'entra' && (
          <label className="check">
            <input type="checkbox" name="skip" checked={skip} onChange={e => setSkip(e.target.checked)} />
            仅同步人员，保留原有部门归属
          </label>
        )}
        <button className="primary" id="preview" onClick={read}>
          预览同步范围
        </button>
      </section>
    );

  const { plan, available, seats } = preview;
  const { matches, license } = plan;
  const { people, units } = selection;
  const deptNames = new Map(departments.map(d => [d.id, d.name]));
  const current = new Set(preview.existingDepartments);
  const accounts = new Map(available.map(x => [x.accountId, x.fullname]));
  const needed = requiredSeats(matches, people);
  const env = !license.isPrivate
    ? '公有云'
    : !license.isPlatform
      ? '私有部署'
      : license.standardMode
        ? '私有部署平台版（标准模式）'
        : '私有部署平台版';
  const policy =
    platform === 'entra'
      ? '按 Entra 登录名在全平台匹配，并用该邮箱开户'
      : license.useContacts
        ? '先查找已有账号，开户使用平台提供的手机号或邮箱'
        : license.isPlatform
          ? '先按手机号或邮箱查找已有账号，开户使用虚拟邮箱'
          : '仅在本组织匹配，开户使用虚拟邮箱';
  const list = matches.filter(({ member: m }) =>
    [m.name, m.id, m.mobile, m.email, m.number].some(x => x?.toLowerCase().includes(keyword.trim().toLowerCase())),
  );
  const pages = Math.max(1, Math.ceil(list.length / 50));
  const valid = list.filter(x => x.action !== '冲突');
  const checked = valid.filter(x => people.has(x.member.id)).length;
  const empty =
    !people.size && !units.size && !plan.departures.length && !plan.removedDepartments.length && !plan.stale.length;
  const over = seats != null && needed > seats;

  function renderTree(parent = '', depth = 0): React.ReactNode {
    return tree.get(parent)?.map(d => (
      <div key={d.id}>
        <label className="check" style={{ paddingLeft: depth * 16 }}>
          <input
            type="checkbox"
            data-unit={d.id}
            checked={units.has(d.id)}
            onChange={e => select(selectBranch(selection, tree, matches, d.id, e.target.checked))}
          />
          {d.name}
          {!current.has(d.id) && <small>新增</small>}
        </label>
        {renderTree(d.id, depth + 1)}
      </div>
    ));
  }

  function updateBinding(account?: string) {
    const next = new Map(bindings);
    if (account) next.set(target!, account);
    else next.delete(target!);
    bind(next);
    setDirty(true);
    match(undefined);
  }

  return (
    <section className="preview">
      <div className="row">
        <h2>选择同步范围</h2>
        <button
          className="link"
          onClick={() => {
            show(undefined);
            bind(new Map());
          }}
        >
          重新预检
        </button>
      </div>
      <p>
        {env} · {policy}。{seats == null ? '试用期内不限名额' : '剩余名额 ' + seats + ' 个'}。
      </p>
      <div className="hint">本次同步不会办理离职或删除部门。下方名单需在同步完成后另行确认。</div>
      <Summary title="待确认离职" items={plan.departures} />
      <Summary title="待确认删除部门" items={plan.removedDepartments} />
      <Summary title="本地已不在职，未选恢复时将停用绑定" items={plan.stale} />
      <div className="row tools">
        <input
          type="search"
          placeholder="搜索姓名、手机号、邮箱或工号"
          value={keyword}
          onChange={e => {
            filter(e.target.value);
            move(0);
          }}
        />
        <button onClick={read}>重新计算匹配</button>
      </div>
      <div className={departments.length ? 'split' : ''}>
        {departments.length > 0 && (
          <aside>
            <label className="check">
              <input
                type="checkbox"
                id="allUnits"
                checked={
                  units.size === departments.length &&
                  matches.every(m => m.action === '冲突' || people.has(m.member.id))
                }
                ref={el => {
                  if (el) el.indeterminate = !el.checked && !!(units.size || people.size);
                }}
                onChange={e =>
                  select(
                    e.target.checked
                      ? {
                          units: new Set(deptNames.keys()),
                          people: new Set(matches.filter(m => m.action !== '冲突').map(m => m.member.id)),
                        }
                      : { units: new Set(), people: new Set() },
                  )
                }
              />
              全部部门和人员
            </label>
            {renderTree()}
            <small>勾选部门将选中子部门及成员，可再单独调整人员。</small>
          </aside>
        )}
        <div id="members" className="scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="全选搜索结果"
                    disabled={!valid.length}
                    checked={!!valid.length && checked === valid.length}
                    ref={el => {
                      if (el) el.indeterminate = checked > 0 && checked < valid.length;
                    }}
                    onChange={e => {
                      const next = new Set(people);
                      for (const x of valid) e.target.checked ? next.add(x.member.id) : next.delete(x.member.id);
                      select({ people: next, units });
                    }}
                  />
                </th>
                <th>成员</th>
                <th>部门</th>
                <th>操作</th>
                <th>组织账号</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(page * 50, page * 50 + 50).map(({ member: m, action, accountId }) => (
                <tr key={m.id}>
                  <td>
                    <input
                      type="checkbox"
                      data-person={m.id}
                      checked={people.has(m.id)}
                      disabled={action === '冲突'}
                      aria-label={m.name}
                      onChange={e => select({ people: toggle(people, m.id, e.target.checked), units })}
                    />
                  </td>
                  <td>
                    {m.name}
                    <small>{platform === 'entra' ? m.email : m.mobile || m.email || m.id}</small>
                  </td>
                  <td>
                    {m.departments
                      .map(d => deptNames.get(d))
                      .filter(Boolean)
                      .join('、') || '—'}
                  </td>
                  <td className={['恢复', '冲突'].includes(action) ? 'warn' : ''}>{action}</td>
                  <td>
                    {['更新', '恢复'].includes(action) ? (
                      accountId
                    ) : (
                      <button
                        className="link"
                        onClick={() => {
                          match(m.id);
                          search('');
                        }}
                      >
                        {accounts.get(bindings.get(m.id) || accountId || '') || '选择账号'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <p className="center">没有符合条件的成员</p>}
          <div className="row pager">
            共 {list.length} 人
            <div className="inline">
              <button disabled={!page} onClick={() => move(page - 1)}>
                上一页
              </button>
              {page + 1} / {pages}
              <button disabled={page + 1 >= pages} onClick={() => move(page + 1)}>
                下一页
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="row footer">
        <span className={over || dirty ? 'warn' : ''}>
          已选 {units.size} 个部门、{people.size} 人，需 {needed} 个名额{over && ' · 名额不足'}
          {dirty && ' · 请重新计算匹配'}
        </span>
        <button className="primary" id="apply" disabled={dirty || over || empty} onClick={() => ask(true)}>
          同步所选
        </button>
      </div>
      {target && (
        <Dialog title="匹配组织账号" close={() => match(undefined)}>
          <input
            type="search"
            autoFocus
            placeholder="姓名或账号 ID"
            value={query}
            onChange={e => search(e.target.value)}
          />
          <div className="choices">
            {available
              .filter(x => [x.fullname, x.accountId].some(t => t?.includes(query)))
              .slice(0, 100)
              .map(x => (
                <button key={x.accountId} onClick={() => updateBinding(x.accountId)}>
                  {x.fullname}
                  <small>{x.accountId}</small>
                </button>
              ))}
          </div>
          <button className="link" onClick={() => updateBinding()}>
            恢复自动匹配
          </button>
        </Dialog>
      )}
      {confirm && (
        <Confirm
          title="确认同步"
          label="开始同步"
          close={() => ask(false)}
          accept={() =>
            run(async () => {
              await api('/sync', {
                ...request,
                revision: plan.revision,
                memberIds: [...people],
                departmentIds: [...units],
              });
              await refresh('pending');
            }, '同步完成。尚未办理离职或删除部门。')
          }
        >
          将同步 {units.size} 个部门、{people.size} 人。未选入同步的本地失效绑定将停用。
          <p>离职和删除部门需在待处理事项中另行确认。</p>
        </Confirm>
      )}
    </section>
  );
}
