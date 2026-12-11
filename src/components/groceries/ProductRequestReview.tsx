import { useState } from 'react';
import { Alert, Button, Input, Modal, Select, Table } from 'antd';
import { useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import type { Product } from '@/types/groceries';
import { problem, useProviderData } from './providers/providerApi';

interface Pending {
  id: string; branchid: string; branchname: string; providername: string; name: string; pack: string; barcode: string;
  notes: string; requestedat: number;
}
const path = '/fmcg/catalog/product-requests';

export function ProductRequestReview({admin,products}: {admin: string; products: Product[]}) {
  const [page, setPage] = useState(0);
  const [selected, select] = useState<Pending>();
  const queue = useProviderData<Pending[]>(admin, path + '?offset=' + page * 50);
  return <div>{queue.isError && <Alert type="error" message={problem(queue.error)}
    action={<Button onClick={() => queue.refetch()}>Retry</Button>} />}
    <Table rowKey="id" loading={queue.isLoading} dataSource={queue.data} pagination={false}
      locale={{emptyText:'No pending requests on this page'}} columns={[
        {title:'Product', render:(_,r) => r.name + ' · ' + r.pack},
        {title:'Provider / branch',render:(_,r) => r.providername + ' / ' + r.branchname}, {title:'Submitted',render:(_,r) => new Date(r.requestedat).toLocaleString()},
        {title:'Action',render:(_,r) => <Button onClick={() => select(r)}>Review</Button>},
      ]} />
    {(page > 0 || queue.data?.length === 50) && <nav aria-label="Request pages">
      <Button disabled={!page} onClick={() => setPage(page-1)}>Previous</Button> Page {page+1}
      <Button disabled={queue.data?.length !== 50} onClick={() => setPage(page+1)}>Next</Button></nav>}
    {selected && <Review key={selected.id} row={selected} products={products} close={() => {
      select(undefined); void queue.refetch();
    }} />}</div>;
}

function Review({row,products,close}: {row: Pending; products: Product[]; close: () => void}) {
  const [sku,setSku] = useState<string>();
  const [note,setNote] = useState('');
  const options = products.filter(p => p.status === 'PUBLISHED').flatMap(p =>
    p.variants.filter(v => v.active && v.sku).map(v => ({value:v.sku!,label:p.name + ' · ' + v.name + ' · ' + v.sku})));
  const review = useMutation({mutationFn:(status: 'APPROVED'|'REJECTED') =>
    api.put(path + '/' + row.id,{status,sku:status === 'APPROVED' ? sku : null,note:note.trim()}), onSuccess:close});
  return <Modal open title="Review product request" closable={!review.isPending} onCancel={close} maskClosable={false}
    keyboard={!review.isPending} footer={<>
      <Button disabled={review.isPending} onClick={close}>Close</Button>
      <Button disabled={review.isPending || !note.trim()} onClick={() => review.mutate('REJECTED')}>Reject with reason</Button>
      <Button type="primary" disabled={review.isPending || !sku} onClick={() => review.mutate('APPROVED')}>Approve SKU</Button></>}>
    <p>{row.providername} / {row.branchname} · {row.name} · {row.pack}</p>{row.barcode && <p>Barcode {row.barcode}</p>}{row.notes && <p>{row.notes}</p>}
    <p>Choose the published variant that matches this request. If it is missing, publish it in Products first.</p>
    <Select style={{width:'100%'}} aria-label="Published variant" placeholder="Search products or SKUs" showSearch
      optionFilterProp="label" options={options} value={sku} onChange={setSku} />
    <label>Response to branch<Input.TextArea value={note} onChange={e => setNote(e.target.value)} maxLength={1000} /></label>
    {review.isError && <Alert type="error" message={problem(review.error)} />}
  </Modal>;
}
