'use client';

import { useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, InputNumber, Modal, Popconfirm, Space, Spin } from 'antd';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { inspectionApi } from '@/lib/inspection';
import type { InventoryInput, InventoryItem } from '@/types/inspection';

export function InventoryEditor({ villaid }: { villaid: string }) {
  const client = useQueryClient();
  const key = ['inspection-inventory', villaid];
  const inventory = useQuery({ queryKey: key, queryFn: () => inspectionApi.inventory(villaid), retry: false });
  const [editor, setEditor] = useState<InventoryItem | 'new' | null>(null);
  const [form] = Form.useForm<InventoryInput>();
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const save = useMutation({
    mutationFn: (input: InventoryInput) => {
      const item = editor && editor !== 'new' ? editor : undefined;
      return inspectionApi.save(villaid, { ...input, version: item?.version }, item?.id);
    },
    onSuccess: async () => { setEditor(null); await refresh(); },
    onError: refresh,
  });
  const archive = useMutation({
    mutationFn: (item: InventoryItem) => inspectionApi.archive(villaid, item),
    onSettled: refresh,
  });

  function open(item: InventoryItem | 'new') {
    save.reset();
    setEditor(item);
    form.setFieldsValue(item === 'new'
      ? { room: '', name: '', quantity: 1, displayorder: 0, instructions: '', conditionnotes: '', verifycondition: false }
      : { ...item.baseline, verifycondition: false });
  }

  if (inventory.isPending) return <Spin aria-label="Loading inventory" />;
  if (inventory.isError) {
    if (isAxiosError(inventory.error) && inventory.error.response?.status === 403)
      return <p>Only the villa owner can manage inspection inventory.</p>;
    return <Alert type="error" message="Could not load inventory" action={<Button onClick={() => inventory.refetch()}>Retry</Button>} />;
  }

  return <section>
    <h1>Inspection inventory</h1>
    <Button type="primary" onClick={() => open('new')}>Add item</Button>
    {!inventory.data.length && <p>Add the items employees should check when a guest leaves.</p>}
    {archive.isError && <Alert type="error" message="Could not archive this item. Check the latest inventory and retry." />}
    {inventory.data.map(({ id, baseline }, index) => <div key={id}>
      {(index === 0 || inventory.data[index - 1].baseline.room !== baseline.room) && <h2>{baseline.room}</h2>}
      <Space wrap>
        <strong>{baseline.name} × {baseline.quantity}</strong>
        <Button onClick={() => open(inventory.data[index])}>Edit</Button>
        <Popconfirm title="Archive this item for future stays?" onConfirm={() => archive.mutate(inventory.data[index])}>
          <Button disabled={archive.isPending}>Archive</Button>
        </Popconfirm>
      </Space>
      <p>{baseline.conditionnotes || 'Condition unknown'} · {baseline.verifiedat
        ? `Verified ${new Date(baseline.verifiedat).toLocaleDateString()}` : 'Unverified'}</p>
      {baseline.instructions && <p>{baseline.instructions}</p>}
    </div>)}
    <Modal open={editor !== null} forceRender title={editor === 'new' ? 'Add inventory item' : 'Edit inventory item'}
      okText="Save" confirmLoading={save.isPending} onOk={() => form.submit()}
      onCancel={() => { if (!save.isPending) setEditor(null); }}>
      <Form layout="vertical" form={form} onFinish={input => save.mutate(input)}>
        <Form.Item name="room" label="Room" rules={[{ required: true, whitespace: true }]}><Input maxLength={100} /></Form.Item>
        <Form.Item name="name" label="Item" rules={[{ required: true, whitespace: true }]}><Input maxLength={160} /></Form.Item>
        <Form.Item name="quantity" label="Expected quantity" rules={[{ required: true }]}><InputNumber min={1} precision={0} /></Form.Item>
        <Form.Item name="displayorder" label="Walking order" rules={[{ required: true }]}><InputNumber min={0} precision={0} /></Form.Item>
        <Form.Item name="instructions" label="How to check"><Input.TextArea maxLength={1000} /></Form.Item>
        <Form.Item name="conditionnotes" label="Known condition"><Input.TextArea maxLength={1000} /></Form.Item>
        <Form.Item name="verifycondition" valuePropName="checked"><Checkbox>I verified this condition today</Checkbox></Form.Item>
      </Form>
      {save.isError && <Alert type="error" message={isAxiosError(save.error) && save.error.response?.status === 409
        ? 'Inventory changed. Close this form and reopen the latest item.'
        : (isAxiosError(save.error) && save.error.response?.data?.message) || 'Could not save this item.'} />}
    </Modal>
  </section>;
}
