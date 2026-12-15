import { useEffect, useState } from 'react';
import { type Actions, type Entry } from './api';
import { toggle } from './selection';
import { Confirm } from './ui';

export function PendingItems({ org, run, api, refresh }: Actions) {
  const [people, setPeople] = useState(new Set<string>());
  const [units, setUnits] = useState(new Set<string>());
  const [confirm, ask] = useState(false);
  const pending = org.pending;
  if (!pending || (!pending.members.length && !pending.departments.length))
    return <p className="empty">暂无待确认的人员或部门</p>;

  function list(kind: 'members' | 'departments', items: Entry[]) {
    if (!items.length) return null;
    const [selected, update] = kind === 'members' ? ([people, setPeople] as const) : ([units, setUnits] as const);
    return (
      <section className="step">
        <h2>
          {kind === 'members' ? '待确认离职' : '待删除部门'} · {items.length}
        </h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>选择</th>
                <th>名称</th>
                <th>平台 ID</th>
                <th>组织内 ID</th>
              </tr>
            </thead>
            <tbody>
              {items.map(x => (
                <tr key={x.id}>
                  <td>
                    <input
                      type="checkbox"
                      data-kind={kind}
                      aria-label={x.name}
                      checked={selected.has(x.id)}
                      onChange={e => update(toggle(selected, x.id, e.target.checked))}
                    />
                  </td>
                  <td>{x.name}</td>
                  <td>{x.id}</td>
                  <td>{x.accountId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }
  return (
    <>
      <div className="hint caution">
        以下人员或部门不在本次平台可见范围内。请先排除授权范围变化，再逐项勾选。未选项会保留。
      </div>
      {list('members', pending.members)}
      {list('departments', pending.departments)}
      <div className="actions">
        <button className="danger" id="remove" disabled={!people.size && !units.size} onClick={() => ask(true)}>
          确认移除
        </button>
      </div>
      {confirm && (
        <Confirm
          title="再次确认移除"
          label="确认执行"
          danger
          close={() => ask(false)}
          accept={() =>
            run(async () => {
              await api('/confirm-removal', {
                batchId: pending.batchId,
                confirm: true,
                memberIds: [...people],
                departmentIds: [...units],
              });
              await refresh('pending');
            }, '已处理所选事项')
          }
        >
          {people.size > 0 && (
            <p>
              办理离职 {people.size} 人<br />
              {pending.members
                .filter(x => people.has(x.id))
                .map(x => x.name + ' (' + x.id + ')')
                .join('、')}
            </p>
          )}
          {units.size > 0 && (
            <p>
              删除部门 {units.size} 项<br />
              {pending.departments
                .filter(x => units.has(x.id))
                .map(x => x.name + ' (' + x.id + ')')
                .join('、')}
            </p>
          )}
          <strong className="red">此操作会实际修改组织通讯录。</strong>
        </Confirm>
      )}
    </>
  );
}

interface RecordRow {
  time: string;
  actor: string;
  action: string;
}

export function Records({ tab, api, run, refresh }: Actions & { tab: 'history' | 'relations' }) {
  const [logs, history] = useState<RecordRow[]>([]);
  const [links, relations] = useState<Entry[]>([]);
  const [selected, choose] = useState<Entry>();
  const [query, search] = useState('');
  const [loading, wait] = useState(true);
  const [error, fail] = useState('');
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (tab === 'history') {
        const rows = await api<RecordRow[]>('/history');
        if (active) history(rows);
      } else {
        const rows = await api<Entry[]>('/relations');
        if (active) relations(rows);
      }
    };
    load()
      .catch(err => {
        if (active) fail(err.message);
      })
      .finally(() => {
        if (active) wait(false);
      });
    return () => {
      active = false;
    };
  }, [tab]);
  if (loading || error) return <p className="empty">{error || '正在读取…'}</p>;
  if (tab === 'history')
    return logs.length ? (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>时间</th>
              <th>操作人 ID</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((x, i) => (
              <tr key={i}>
                <td>{new Date(x.time).toLocaleString()}</td>
                <td>{x.actor}</td>
                <td>{x.action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className="empty">暂无操作记录</p>
    );
  const rows = links.filter(x =>
    [x.name, x.id, x.accountId].some(s => s.toLowerCase().includes(query.trim().toLowerCase())),
  );
  return (
    <>
      <div className="row tools">
        <h2>成员绑定</h2>
        <input type="search" placeholder="搜索成员或平台 ID" value={query} onChange={e => search(e.target.value)} />
      </div>
      {rows.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>组织成员</th>
                <th>平台 ID</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={x.binding}>
                  <td>
                    {x.name || '已不在职'}
                    <small>{x.accountId}</small>
                  </td>
                  <td>{x.id}</td>
                  <td>{x.stale ? '绑定待修正' : '有效'}</td>
                  <td>
                    <button className="link" data-index={i} onClick={() => choose(x)}>
                      解绑
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">没有匹配的绑定</p>
      )}
      {selected && (
        <Confirm
          title="解除账号绑定"
          label="解绑"
          danger
          close={() => choose(undefined)}
          accept={() =>
            run(async () => {
              await api('/unbind', selected);
              await refresh('relations');
            })
          }
        >
          解除 {selected.name || selected.accountId} 与 {selected.id} 的绑定？解绑不会办理离职。
        </Confirm>
      )}
    </>
  );
}
