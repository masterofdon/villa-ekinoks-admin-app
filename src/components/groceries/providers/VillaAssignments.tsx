import { useState } from 'react';
import { Alert, Button, Form, Modal, Select, Space, Spin } from 'antd';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import api from '@/lib/api';
import type { Page, Villa } from '@/types';
import { geography, problem, useProviderData } from './providerApi';

interface Eligible { branchid: string; branchname: string; providername: string }
interface Assignment { primary: string | null; backups: string[]; version: number; eligible: Eligible[] }

export function VillaAssignments({ admin, close }: { admin: string; close: () => void }) {
  const [page, setPage] = useState(0);
  const [villa, setVilla] = useState<string>();
  const villas = useProviderData<Page<Villa>>(admin, '/villas?page=' + page + '&size=50&sort=id');
  function changePage(next: number) { setVilla(undefined); setPage(next); }
  return <Modal title="Villa grocery assignments" open onCancel={close} footer={null}>
    <Form layout="vertical">
      <Form.Item label="Villa"><Select aria-label="Villa" showSearch optionFilterProp="label" placeholder="Choose a villa"
        loading={villas.isLoading} value={villa} onChange={setVilla}
        options={villas.data?.content.map(v => ({ value: v.id, label: v.publicinfo?.name || v.id }))} /></Form.Item>
      {villas.isError && <Alert type="error" message={problem(villas.error)} action={<Button onClick={() => villas.refetch()}>Retry</Button>} />}
      {(page > 0 || villas.data?.last === false) && <Space><Button disabled={!page} onClick={() => changePage(page - 1)}>Previous villas</Button>
        <Button disabled={!villas.data || villas.data.last} onClick={() => changePage(page + 1)}>More villas</Button></Space>}
    </Form>
    {villa && <AssignmentDetails key={villa} admin={admin} villa={villa} />}
  </Modal>;
}

function AssignmentDetails({ villa, admin }: { villa: string; admin: string }) {
  const url = geography + '/villas/' + encodeURIComponent(villa) + '/services/GROCERY/assignment';
  const query = useProviderData<Assignment>(admin, url);
  if (query.isError) return <Alert type="error" message={problem(query.error)} action={<Button onClick={() => query.refetch()}>Retry</Button>} />;
  if (!query.data) return <Spin />;
  return <Editor key={query.data.version} data={query.data} url={url} refresh={() => query.refetch()} />;
}

function Editor({ data, url, refresh }: { data: Assignment; url: string; refresh: () => Promise<unknown> }) {
  const [primary, setPrimary] = useState(data.primary);
  const [backups, setBackups] = useState(data.backups);
  const [saved, setSaved] = useState(false);
  const eligible = new Set(data.eligible.map(b => b.branchid));
  const options = data.eligible.map(b => ({ value: b.branchid, label: b.providername + ' / ' + b.branchname }));
  const stale = [primary, ...backups].filter((id): id is string => !!id && !eligible.has(id));
  const write = useMutation({ mutationFn: () => api.put(url, { version: data.version, primary, backups }),
    onSuccess: async () => { setSaved(true); await refresh(); } });
  const changed = primary !== data.primary || backups.length !== data.backups.length || backups.some(b => !data.backups.includes(b));
  return <Form layout="vertical" disabled={write.isPending}>
    <p>The primary branch supplies the grocery catalog and receives new orders for this villa.</p>
    {!options.length && <Alert type="info" message="No active branches cover this villa. Check the villa coordinates and branch coverage." />}
    {!!stale.length && <Alert type="warning" message="An assigned branch is no longer eligible. Remove or replace it before saving." />}
    <Form.Item label="Primary branch"><Select allowClear showSearch optionFilterProp="label" aria-label="Primary branch"
      value={primary ?? undefined} placeholder="Unassigned" options={options} onChange={id => {
        setPrimary(id ?? null); setBackups(id ? backups.filter(b => b !== id) : []); setSaved(false);
      }} /></Form.Item>
    <Form.Item label="Backup branches"><Select mode="multiple" showSearch optionFilterProp="label" aria-label="Backup branches"
      disabled={!primary || write.isPending} value={backups} options={options.filter(b => b.value !== primary)}
      onChange={ids => {setBackups(ids); setSaved(false);}} /></Form.Item>
    {write.isError && <Alert type="error" message={isAxiosError(write.error) && write.error.response?.status === 409
      ? 'Assignment or eligibility changed. Reload and review your selection.' : problem(write.error)}
      action={<Button onClick={refresh}>Reload</Button>} />}
    <Button type="primary" loading={write.isPending} disabled={!changed || !!stale.length} onClick={() => write.mutate()}>Save assignment</Button>
    {saved && <span role="status"> Assignment saved</span>}
  </Form>;
}
