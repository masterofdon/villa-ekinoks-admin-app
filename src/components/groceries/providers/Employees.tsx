import { useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, Modal, Select, Space, Table } from 'antd';
import { useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import { label, options, problem, providers, useProviderData, type Assignment, type Member, type Provider } from './providerApi';

const privileges = options(["VIEW_BRANCH","UPDATE_BRANCH","MANAGE_OPERATING_HOURS","MANAGE_OPERATIONAL_STATUS","MANAGE_ORDER_POLICY","MANAGE_DELIVERY_POLICY","VIEW_COVERAGE_AREAS","VIEW_INVENTORY","ADD_INVENTORY_PRODUCT","UPDATE_INVENTORY","REMOVE_INVENTORY_PRODUCT","UPDATE_STOCK","UPDATE_AVAILABILITY","VIEW_SUPPLY_PRICE","UPDATE_SUPPLY_PRICE","IMPORT_INVENTORY","IMPORT_SUPPLY_PRICES","IMPORT_STOCK","FULL_SYNCHRONIZE_INVENTORY","VIEW_IMPORT_HISTORY","DOWNLOAD_IMPORT_REPORT","VIEW_STOCK_HISTORY","SUBMIT_PRODUCT_REQUEST","VIEW_ORDERS","ACCEPT_ORDER","REJECT_ORDER","START_PREPARATION","COMPLETE_PREPARATION","REPORT_FULFILLMENT_EXCEPTION","PROPOSE_SUBSTITUTION","VIEW_ORDER_HISTORY","VIEW_DELIVERIES","ASSIGN_DELIVERY","DISPATCH_ORDER","VIEW_ASSIGNED_DELIVERIES","COMPLETE_ASSIGNED_DELIVERY","REPORT_DELIVERY_EXCEPTION","VIEW_BRANCH_STATISTICS"]);
const branchRoles = options(['BRANCH_MANAGER', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'ORDER_OPERATOR', 'DELIVERY_MANAGER', 'DELIVERY_OPERATOR']);

export function Employees({ provider, admin }: { provider: Provider; admin: string }) {
  const members = useProviderData<Member[]>(admin, providers + '/' + provider.id + '/members');
  const [edit, setEdit] = useState<Member | 'new'>();
  return <Space direction="vertical" style={{ width: '100%' }}>
    <Button onClick={() => setEdit('new')}>Add employee</Button>
    {members.isError && <Alert type="error" message={problem(members.error)} action={<Button onClick={() => members.refetch()}>Retry</Button>} />}
    <Table rowKey="userid" loading={members.isLoading} dataSource={members.data} scroll={{ x: true }} columns={[
      { title: 'Account ID', dataIndex: 'userid' }, { title: 'Role', dataIndex: 'role', render: label },
      { title: 'Access', render: (_, m) => m.active ? 'Active' : 'Inactive' },
      { title: 'Assignments', render: (_, m) => m.role === 'EMPLOYEE' ? m.branches.map(a =>
        provider.branches.find(b => b.id === a.branchid)?.name ?? a.branchid).join(', ') || 'None' : 'Provider-wide' },
      { title: '', render: (_, m) => <Button disabled={m.userid === admin} onClick={() => setEdit(m)}>Edit access</Button> },
    ]} />
    {edit && <MemberEditor provider={provider} member={edit === 'new' ? undefined : edit}
      close={() => setEdit(undefined)} saved={() => { setEdit(undefined); void members.refetch(); }} />}
  </Space>;
}

function MemberEditor({ provider, member, close, saved }: { provider: Provider; member?: Member; close: () => void; saved: () => void }) {
  const [userid, setUser] = useState(member?.userid ?? '');
  const [role, setRole] = useState(member?.role ?? 'EMPLOYEE');
  const [active, setActive] = useState(member?.active ?? true);
  const [assignments, setAssignments] = useState<Assignment[]>(member?.branches ?? []);
  const write = useMutation({ mutationFn: () => api.put(providers + '/' + provider.id + '/members', {
    userid: userid.trim(), role, active, version: member?.version,
    branches: role === 'EMPLOYEE' ? assignments.map(({ branchid, role, overrides }) => ({ branchid, role, overrides })) : [],
  }), onSuccess: saved });
  function update(branchid: string, change: Partial<Assignment>) {
    setAssignments(assignments.map(a => a.branchid === branchid ? { ...a, ...change } : a));
  }
  return <Modal open title="Employee access" onCancel={close} okText="Save access" onOk={() => write.mutate()}
    keyboard={!write.isPending} closable={!write.isPending} cancelButtonProps={{ disabled: write.isPending }}
    okButtonProps={{ disabled: !userid.trim() }} confirmLoading={write.isPending} maskClosable={false}>
    <Form layout="vertical">
      <Form.Item label="Existing Ekinoks account ID"><Input aria-label="Existing Ekinoks account ID" value={userid} disabled={!!member} onChange={e => setUser(e.target.value)} /></Form.Item>
      <Form.Item label="Provider role"><Select aria-label="Provider role" value={role} onChange={setRole} options={options(['EMPLOYEE','OWNER','ADMIN','FINANCE'])} /></Form.Item>
      {member && <Form.Item><Checkbox checked={active} onChange={e => setActive(e.target.checked)}>Active membership</Checkbox></Form.Item>}
      {role === 'EMPLOYEE' && <>
        <Form.Item label="Assigned branches"><Select aria-label="Assigned branches" mode="multiple" value={assignments.map(a => a.branchid)}
          options={provider.branches.map(b => ({ value: b.id, label: b.name }))}
          onChange={(ids: string[]) => setAssignments(ids.map(branchid => assignments.find(a => a.branchid === branchid) ??
            { branchid, role: 'ORDER_OPERATOR', overrides: {} }))} /></Form.Item>
        {assignments.map(a => <fieldset key={a.branchid} style={{ padding: 12, marginBottom: 12 }}>
          <legend>{provider.branches.find(b => b.id === a.branchid)?.name}</legend>
          <Form.Item label="Branch role"><Select aria-label="Branch role" value={a.role} options={branchRoles} onChange={role => update(a.branchid, { role })} /></Form.Item>
          {['GRANT', 'DENY'].map(kind => <Form.Item key={kind} label={kind === 'GRANT' ? 'Explicit grants' : 'Explicit denials'}>
            <Select aria-label={kind === 'GRANT' ? 'Explicit grants' : 'Explicit denials'} mode="multiple" showSearch optionFilterProp="label" options={privileges} value={Object.keys(a.overrides).filter(p => a.overrides[p] === kind)}
              onChange={(selected: string[]) => {
                const overrides = Object.fromEntries(Object.entries(a.overrides).filter(([,v]) => v !== kind));
                selected.forEach(p => { overrides[p] = kind; });
                update(a.branchid, { overrides });
              }} />
          </Form.Item>)}
        </fieldset>)}
      </>}
      {write.isError && <Alert type="error" message={problem(write.error)} />}
    </Form>
  </Modal>;
}
