'use client';

import { useState } from 'react';
import { Alert, Button, Card, Checkbox, Input, InputNumber, Modal, Space } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { checkoutApi } from '@/lib/inspection';
import { formatDisplayDate, villaToday } from '@/lib/date-utils';
import type { AssignedCheckout, InspectionLine, InspectionSnapshot, Observation } from '@/types/inspection';
import { itemResult } from './itemResult';
import styles from './MyCheckouts.module.css';

type Workspace = { villaid: string; employee: string };
type Draft = Observation & { line: InspectionLine; revision: number };

export function MyCheckouts({ villaid, employee }: Workspace) {
  const [selected, setSelected] = useState<AssignedCheckout | null>(null);
  const list = useQuery({ queryKey: ['my-checkouts', villaid, employee],
    queryFn: () => checkoutApi.list(villaid), refetchInterval: 60_000 });
  const today = villaToday(new Date());
  if (selected) return <CheckoutForm key={selected.id} villaid={villaid} employee={employee} task={selected}
    onBack={() => { setSelected(null); void list.refetch(); }} />;
  return <main className={styles.page}>
    <h1>My checkouts</h1>
    {list.isPending && <p>Loading assigned checkouts…</p>}
    {list.isError && <p role="alert">Could not load checkouts. <Button onClick={() => list.refetch()}>Retry</Button></p>}
    {list.isSuccess && (list.data.length ? list.data.map(task => <button key={task.id}
      className={styles.task} onClick={() => setSelected(task)}>
      <strong>Booking {task.bookingcode}</strong>
      <span>{task.enddate < today ? 'Overdue' : task.enddate === today ? 'Due today' : 'Upcoming'} · {formatDisplayDate(task.enddate)}</span>
    </button>) : <p>You have no assigned checkouts.</p>)}
  </main>;
}

function CheckoutForm({ villaid, employee, task, onBack }: Workspace & { task: AssignedCheckout; onBack: () => void }) {
  const client = useQueryClient();
  const key = ['assigned-checkout', villaid, employee, task.id];
  const detail = useQuery({ queryKey: key, queryFn: () => checkoutApi.detail(villaid, task.id), retry: false });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState(false);
  function saved(snapshot: InspectionSnapshot) {
    client.setQueryData(key, snapshot);
    setDraft(null);
    setConfirm(false);
    void client.invalidateQueries({ queryKey: ['my-checkouts', villaid, employee] });
  }
  const record = useMutation({
    mutationFn: ({ line, revision, ...result }: Draft) => checkoutApi.record(villaid, task.id, line.id, revision, result),
    onSuccess: saved,
  });
  const submit = useMutation({ mutationFn: (revision: number) => checkoutApi.submit(villaid, task.id, revision),
    onSuccess: saved });
  const failure = record.error || submit.error;
  const error = failure && <Alert type="error" message={isAxiosError(failure) && failure.response?.status === 409
    ? 'This checklist changed. Reload before continuing.'
    : 'Could not save. Check your connection and assignment, then retry.'}
    action={<Button onClick={() => { setDraft(null); setConfirm(false); record.reset(); submit.reset(); void detail.refetch(); }}>Reload</Button>} />;
  const snapshot = detail.data;
  const complete = snapshot?.items.filter(line => line.outcome).length ?? 0;
  const busy = record.isPending || submit.isPending;
  function edit(line: InspectionLine, revision: number) {
    record.reset();
    setDraft({ line, revision, outcome: line.outcome === 'UNCHECKED' ? 'UNCHECKED' : 'DISCREPANCY',
      damaged: line.damaged ?? 0, missing: line.missing ?? 0, note: line.note ?? '' });
  }
  const unchecked = draft?.outcome === 'UNCHECKED';
  const valid = draft && (unchecked ? !!draft.note.trim()
    : draft.damaged + draft.missing > 0 && draft.damaged + draft.missing <= draft.line.baseline.quantity
      && (draft.damaged === 0 || !!draft.note.trim()));
  return <main className={styles.page}>
    <Button onClick={onBack} disabled={busy}>Back to my checkouts</Button>
    <h1>Booking {task.bookingcode}</h1>
    <p>Departure · {formatDisplayDate(task.enddate)}</p>
    {detail.isPending && <p>Loading checklist…</p>}
    {detail.isError && <p role="alert">Checklist unavailable. <Button onClick={() => detail.refetch()}>Retry</Button></p>}
    {detail.isSuccess && snapshot && <>
      <p role="status">{snapshot.submittedat ? 'Inspection submitted' : `${complete} of ${snapshot.items.length} items recorded`}</p>
      {snapshot.latebaseline && <Alert message="Inventory captured after arrival. Starting condition is unknown." type="warning" />}
      {snapshot.items.map(line => <Card key={line.id} size="small">
        <small>{line.baseline.room}</small>
        <h2>{line.baseline.name} × {line.baseline.quantity}</h2>
        <p>{line.baseline.conditionnotes || 'Condition unknown'} · {line.baseline.verifiedat ? 'Verified baseline' : 'Unverified baseline'}</p>
        {line.baseline.instructions && <p>{line.baseline.instructions}</p>}
        <p><strong>{itemResult(line)}</strong>{line.note && ` · ${line.note}`}</p>
        {!snapshot.submittedat && <Space wrap>
          <Button size="large" disabled={busy || line.outcome === 'AS_EXPECTED'} onClick={() =>
            record.mutate({ line, revision: snapshot.revision, outcome: 'AS_EXPECTED', damaged: 0, missing: 0, note: '' })}>As expected</Button>
          <Button size="large" disabled={busy} onClick={() => edit(line, snapshot.revision)}>Record exception</Button>
        </Space>}
      </Card>)}
      {!draft && !confirm && error}
      {!snapshot.submittedat && <Button size="large" type="primary" disabled={busy || !complete || complete !== snapshot.items.length}
        onClick={() => setConfirm(true)}>Submit inspection</Button>}
      <Modal title="Submit this inspection?" open={confirm} okText="Submit" confirmLoading={submit.isPending}
        onCancel={() => { if (!submit.isPending) setConfirm(false); }} onOk={() => submit.mutate(snapshot.revision)}>
        <p>Your recorded results will be available to the owner as a completed report.</p>{error}
      </Modal>
    </>}
    {draft && <Modal title={draft.line.baseline.name} open okText="Save result" okButtonProps={{ disabled: !valid }}
      confirmLoading={record.isPending} onCancel={() => { if (!record.isPending) setDraft(null); }}
      onOk={() => record.mutate({ ...draft, damaged: unchecked ? 0 : draft.damaged, missing: unchecked ? 0 : draft.missing })}>
      <div className={styles.fields}>
        <p>Expected quantity · {draft.line.baseline.quantity}</p>
        <Checkbox checked={unchecked} onChange={event => setDraft({ ...draft, outcome: event.target.checked ? 'UNCHECKED' : 'DISCREPANCY' })}>
          Unable to check this item
        </Checkbox>
        {!unchecked && <>
          <label>Damaged <InputNumber size="large" inputMode="numeric" min={0} max={draft.line.baseline.quantity} precision={0}
            value={draft.damaged} onChange={value => setDraft({ ...draft, damaged: value ?? 0 })} /></label>
          <label>Missing <InputNumber size="large" inputMode="numeric" min={0} max={draft.line.baseline.quantity} precision={0}
            value={draft.missing} onChange={value => setDraft({ ...draft, missing: value ?? 0 })} /></label>
          <p>{draft.damaged + draft.missing > draft.line.baseline.quantity ? 'Counts exceed the expected quantity.'
            : `${draft.line.baseline.quantity - draft.damaged - draft.missing} as expected`}</p>
        </>}
        <label>{unchecked ? 'Why could this item not be checked?' : draft.damaged ? 'Describe the damage' : 'Notes (optional)'}
          <Input.TextArea rows={3} value={draft.note} maxLength={1000} onChange={event => setDraft({ ...draft, note: event.target.value })} />
        </label>
        {error}
      </div>
    </Modal>}
  </main>;
}
