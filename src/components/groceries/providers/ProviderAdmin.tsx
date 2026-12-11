'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Card, Descriptions, Popconfirm, Select, Space, Spin, Table, Tabs, Tag } from 'antd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCatalogAccess, useCurrentUser } from '@/hooks/api';
import api from '@/lib/api';
import { VillaAssignments } from './VillaAssignments';
import { Coverage } from './Coverage';
import { Employees } from './Employees';
import { Onboarding } from './Onboarding';
import { label, problem, providers, useProviderData, type Branch, type Provider, type Summary } from './providerApi';

export function ProviderAdmin() {
  const user = useCurrentUser();
  const access = useCatalogAccess();
  if (user.isLoading || access.isLoading) return <Spin />;
  if (user.isError || access.isError) return <Alert type="error" message="Could not verify administrator access."
    action={<Button onClick={() => { void user.refetch(); void access.refetch(); }}>Retry</Button>} />;
  if (!access.data || !user.data) return <Alert type="warning" message="Provider administration requires a system administrator account." />;
  return <Directory key={user.data.id} admin={user.data.id} />;
}

function Directory({ admin }: { admin: string }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [create, setCreate] = useState(false);
  const [assign, setAssign] = useState(false);
  const list = useProviderData<Summary[]>(admin, providers + '?page=' + page);
  const cache = useQueryClient();
  function refresh() { void cache.invalidateQueries({ queryKey: ['provider-admin', admin] }); }
  return <Space direction="vertical" size="middle" style={{ width: '100%' }}>
    <Link href="/groceries">Grocery catalog</Link>
    {selected ? <><Button onClick={() => setSelected(undefined)}>Back to providers</Button>
      <Details key={selected} id={selected} admin={admin} refresh={refresh} /></>
      : <>
        <h2>Grocery providers</h2>
        <Space wrap><Button type="primary" onClick={() => setCreate(true)}>Onboard provider</Button>
          <Button onClick={() => setAssign(true)}>Villa assignments</Button></Space>
        {list.isError && <Alert type="error" message={problem(list.error)} action={<Button onClick={() => list.refetch()}>Retry</Button>} />}
        <Table rowKey="id" dataSource={list.data} loading={list.isLoading} pagination={false} scroll={{ x: true }} columns={[
          { title: 'Provider', dataIndex: 'legalname', render: (name, p) => <Button type="link" onClick={() => setSelected(p.id)}>{name}</Button> },
          { title: 'Code', dataIndex: 'code' }, { title: 'Type', dataIndex: 'type', render: label },
          { title: 'Status', dataIndex: 'status', render: (s: string) => <Tag>{label(s)}</Tag> },
        ]} />
        <Space><Button disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>Page {page + 1}
          <Button disabled={list.data?.length !== 50} onClick={() => setPage(page + 1)}>Next</Button></Space>
      </>}
    {assign && <VillaAssignments admin={admin} close={() => setAssign(false)} />}
    {create && <Onboarding close={() => setCreate(false)} saved={id => { setCreate(false); setSelected(id); refresh(); }} />}
  </Space>;
}

function Details({ id, admin, refresh }: { id: string; admin: string; refresh: () => void }) {
  const query = useProviderData<Provider>(admin, providers + '/' + id);
  const [add, setAdd] = useState(false);
  const [branchId, setBranch] = useState<string>();
  if (query.isError) return <Alert type="error" message={problem(query.error)} action={<Button onClick={() => query.refetch()}>Retry</Button>} />;
  const p = query.data;
  if (!p) return <Spin />;
  const branch = p.branches.find(b => b.id === branchId) ?? p.branches[0];
  return <Space direction="vertical" style={{ width: '100%' }}>
    <h2>{p.legalname}</h2>
    <Space wrap><Tag>{p.code}</Tag><Tag>{label(p.type)}</Tag><Tag>{label(p.status)}</Tag>
      <Activation provider={p} refresh={refresh} /></Space>
    <Tabs items={[
      { key: 'branches', label: 'Branches and coverage', children: <Space direction="vertical" style={{ width: '100%' }}>
        <Space wrap><Select aria-label="Branch" style={{ minWidth: 200 }} value={branch?.id} onChange={setBranch}
          options={p.branches.map(b => ({ value: b.id, label: b.name + ' · ' + b.code }))} />
          <Button onClick={() => setAdd(true)}>Add branch</Button></Space>
        {branch && <Card key={branch.id} title={branch.name}>
          <Descriptions size="small" column={1} items={[
            { key: 'address', label: 'Delivery base', children: branch.address },
            { key: 'coords', label: 'Coordinates', children: branch.latitude + ', ' + branch.longitude },
            { key: 'timezone', label: 'Time zone', children: branch.timezone },
            { key: 'advance', label: 'Advance ordering', children: branch.maximumadvancedays + ' days' },
            { key: 'mode', label: 'Order acceptance', children: label(branch.acceptancemode) },
            { key: 'status', label: 'Branch status', children: label(branch.status) },
          ]} />
          <Activation provider={p} branch={branch} refresh={refresh} />
          <h3>Delivery coverage</h3><Coverage admin={admin} provider={p.id} branch={branch} />
        </Card>}
      </Space> },
      { key: 'members', label: 'Employees', children: <Employees provider={p} admin={admin} /> },
    ]} />
    {add && <Onboarding provider={p} close={() => setAdd(false)} saved={() => { setAdd(false); refresh(); }} />}
  </Space>;
}

function Activation({ provider, branch, refresh }: { provider: Provider; branch?: Branch; refresh: () => void }) {
  const active = (branch ?? provider).status === 'ACTIVE';
  const action = (active ? 'Pause ' : 'Activate ') + (branch ? 'branch' : 'provider');
  const write = useMutation({ mutationFn: () => api.put(providers + '/' + provider.id +
    (branch ? '/branches/' + branch.id : '') + '/activation', { active: !active }), onSuccess: refresh });
  const blocked = !!branch && !active && provider.status !== 'ACTIVE';
  return <Space wrap><Popconfirm title={action + '?'} onConfirm={() => write.mutateAsync()} okText={action}>
    <Button disabled={blocked} loading={write.isPending}>{action}</Button>
  </Popconfirm>{blocked && <span>Activate the provider first.</span>}
    {write.isError && <Alert type="error" message={problem(write.error)} />}
  </Space>;
}
