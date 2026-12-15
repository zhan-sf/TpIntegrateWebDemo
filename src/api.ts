export const names = { workwx: '企业微信', ding: '钉钉', feishu: '飞书', lark: 'Lark', entra: 'Microsoft Entra' };
export type Platform = keyof typeof names;
export type Tab = 'settings' | 'sync' | 'relations' | 'pending' | 'history';
export interface Integration {
  platform: Platform;
  enabled: boolean;
  delegated: boolean;
  hasSecret: boolean;
  hasPassword: boolean;
  corpId: string;
  groupId: string;
  appId: string;
  agentId: string;
  isProxy: boolean;
  onlyLogin: boolean;
  scan: boolean;
  syncRoot: boolean;
  numberField: string;
  tagField: string;
  customName: string;
  icon: string;
  quickApprove: boolean;
  sidebar: boolean;
  todo: boolean;
  robot: boolean;
  useNewTodo: boolean;
  robotCode: string;
  clientMode: number;
  approvalName: string;
}
export interface Entry {
  id: string;
  name: string;
  accountId: string;
  binding: string;
  stale?: boolean;
}
export interface Pending {
  batchId: string;
  members: Entry[];
  departments: Entry[];
}
export interface Organization {
  id: string;
  name: string;
  isPrivate: boolean;
  webUrl: string;
  app?: Integration;
  pending?: Pending;
  workWxPending: boolean;
}
export interface Session {
  project: string;
  pass: string;
}
export function client({ project, pass }: Session) {
  return async function request<T>(route = '', data?: unknown): Promise<T> {
    const response = await fetch('/api/identity/admin/' + encodeURIComponent(project) + route, {
      method: data === undefined ? 'GET' : 'POST',
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      headers: { Authorization: pass, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result === null)
      throw Error(result?.message || '请求失败，请检查凭证和服务配置 (' + response.status + ')');
    return result;
  };
}

export interface Actions {
  org: Organization;
  api: ReturnType<typeof client>;
  run: (job: () => Promise<void>, success?: string) => void;
  refresh: (tab?: Tab) => Promise<void>;
}
