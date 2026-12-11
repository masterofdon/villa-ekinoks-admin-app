import { useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, Modal, Space, Spin, Table } from 'antd';
import { useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import { geography, problem, useProviderData, type Area, type Branch, type Geometry, type Preview } from './providerApi';

function Boundary({ geometry }: { geometry: Geometry }) {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const polygon of geometry.coordinates) for (const ring of polygon) for (const [x, y] of ring) {
    west = Math.min(west, x); east = Math.max(east, x); south = Math.min(south, y); north = Math.max(north, y);
  }
  return <svg role="img" aria-label="Imported coverage outline" width="100%" height="160"
    viewBox={[west, -north, east - west, north - south].join(' ')}>
    {geometry.coordinates.map((polygon, index) => <path key={index} fill="#b9ddcf" stroke="#286949"
      vectorEffect="non-scaling-stroke" fillRule="evenodd"
      d={polygon.map(ring => ring.map(([x,y], i) => (i ? 'L' : 'M') + x + ' ' + -y).join(' ') + 'Z').join(' ')} />)}
  </svg>;
}

export function Coverage({ admin, provider, branch }: { admin: string; provider: string; branch: Branch }) {
  const list = useProviderData<Area[]>(admin, geography + '/areas?kind=PROVIDER_COVERAGE&branchid=' + branch.id);
  const [edit, setEdit] = useState<string>();
  return <Space direction="vertical" style={{ width: '100%' }}>
    <Button onClick={() => setEdit('new')}>Add coverage area</Button>
    {list.isError && <Alert type="error" message={problem(list.error)} action={<Button onClick={() => list.refetch()}>Retry</Button>} />}
    <Table rowKey="id" loading={list.isLoading} dataSource={list.data} columns={[
      { title: 'Coverage area', dataIndex: 'name' }, { title: 'Status', render: (_, a) => a.active ? 'Active' : 'Inactive' },
      { title: '', render: (_, a) => <Button onClick={() => setEdit(a.id)}>Manage</Button> },
    ]} />
    {edit && <CoverageDialog key={edit} admin={admin} edit={edit} branch={branch.id} provider={provider}
      close={() => setEdit(undefined)} saved={() => { setEdit(undefined); void list.refetch(); }} />}
  </Space>;
}

interface DialogProps { provider: string; branch: string; close: () => void; saved: () => void }
function CoverageDialog({ edit, admin, ...props }: DialogProps & { edit: string; admin: string }) {
  return edit === 'new' ? <AreaEditor {...props} /> : <ExistingArea {...props} id={edit} admin={admin} />;
}
function ExistingArea({ id, admin, ...props }: DialogProps & { id: string; admin: string }) {
  const area = useProviderData<Area>(admin, geography + '/areas/' + id);
  if (!area.data) return <Modal open onCancel={props.close} footer={null} title="Coverage area">
    {area.isError ? <Alert type="error" message={problem(area.error)} action={<Button onClick={() => area.refetch()}>Retry</Button>} /> : <Spin />}
  </Modal>;
  return <AreaEditor {...props} area={area.data} />;
}
function AreaEditor({ provider, branch, area, close, saved }: DialogProps & { area?: Area }) {
  const [id] = useState(() => area?.id ?? crypto.randomUUID());
  const [version] = useState(area?.version);
  const [name, setName] = useState(area?.name ?? '');
  const [active, setActive] = useState(area?.active ?? true);
  const [file, setFile] = useState<File>();
  const [original] = useState(area?.geometry);
  const [preview, setPreview] = useState<Preview>();
  async function input() {
    if (file && file.size > 8000000) throw new Error('Boundary exceeds the import limit.');
    const content = file ? await file.text() : JSON.stringify(original);
    if (!content || content.length > 2000000) throw new Error('Select a boundary of up to two million characters.');
    return { kind: 'PROVIDER_COVERAGE', providerid: provider, branchid: branch, name: name.trim(), active,
      version, format: file?.name.toLowerCase().endsWith('.kml') ? 'KML' : 'GEOJSON', content };
  }
  const check = useMutation({ mutationFn: async () => (await api.post<{ object: Preview }>(geography + '/preview',
    await input(), { params: { id } })).data.object, onSuccess: setPreview });
  const write = useMutation({ mutationFn: async () => api.put(geography + '/areas/' + id, await input()), onSuccess: saved });
  const busy = check.isPending || write.isPending;
  return <Modal open title={area ? 'Manage coverage area' : 'Add coverage area'} onCancel={close} closable={!busy}
    maskClosable={false} keyboard={!busy} cancelButtonProps={{ disabled: busy }} okText="Save area" confirmLoading={write.isPending}
    okButtonProps={{ disabled: !preview || !!preview.conflicts.length || busy }} onOk={() => write.mutate()}>
    <Form layout="vertical" disabled={busy}>
      <Form.Item label="Area name"><Input aria-label="Area name" value={name} maxLength={150} onChange={e => { setName(e.target.value); setPreview(undefined); }} /></Form.Item>
      <Form.Item><Checkbox checked={active} onChange={e => { setActive(e.target.checked); setPreview(undefined); }}>Active coverage</Checkbox></Form.Item>
      <Form.Item label={area ? 'Replace boundary (optional)' : 'Boundary file'}>
        <input aria-label="GeoJSON or KML boundary file" type="file" accept=".geojson,.json,.kml" disabled={busy}
          onChange={e => { setFile(e.target.files?.[0]); setPreview(undefined); }} />
      </Form.Item>
      <Button loading={check.isPending} disabled={!name.trim() || !(file || original) || busy} onClick={() => check.mutate()}>Preview boundary</Button>
      {(preview || original) && <Boundary geometry={preview?.geometry ?? original!} />}
      {preview && <Alert type={preview.conflicts.length ? 'warning' : 'info'}
        message={preview.overlaps.length + ' overlapping areas · ' + preview.conflicts.length + ' conflicts'} />}
      {(write.isError || check.isError) && <Alert type="error" message={problem(write.error ?? check.error)} />}
    </Form>
  </Modal>;
}
