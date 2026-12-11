import { Alert, Form, Input, InputNumber, Modal, Select } from 'antd';
import { useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import { options, problem, providers, type Branch, type Provider } from './providerApi';

interface OnboardingValues {
  code?: string;
  legalname?: string;
  type?: string;
  branch: Omit<Branch, 'id' | 'status'>;
}

export function Onboarding({ provider, close, saved }: {
  provider?: Provider; close: () => void; saved: (id: string) => void;
}) {
  const [form] = Form.useForm<OnboardingValues>();
  const write = useMutation({
    mutationFn: async (values: OnboardingValues) => {
      if (provider) {
        await api.post(providers + '/' + provider.id + '/branches', values.branch);
        return provider.id;
      }
      return (await api.post<{ object: Provider }>(providers, values)).data.object.id;
    },
    onSuccess: saved,
  });
  const required = [{ required: true }];
  const code = [...required, { pattern: /^[A-Z0-9][A-Z0-9_-]{0,49}$/, message: 'Use up to 50 uppercase letters, digits, underscores or hyphens, starting with a letter or digit.' }];
  return <Modal open title={provider ? 'Add branch' : 'Onboard provider'} onCancel={close}
    okText={provider ? 'Create branch' : 'Create draft provider'} confirmLoading={write.isPending}
    cancelButtonProps={{ disabled: write.isPending }} closable={!write.isPending} maskClosable={false}
    onOk={() => form.submit()}>
    <Form form={form} layout="vertical" onFinish={values => write.mutate(values)} initialValues={{
      type: 'EXTERNAL', branch: { acceptancemode: 'AUTOMATIC', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
    }}>
      {!provider && <>
        <Form.Item name="legalname" label="Provider legal name" rules={required}><Input maxLength={255} /></Form.Item>
        <Form.Item name="code" label="Provider code" rules={code}><Input /></Form.Item>
        <Form.Item name="type" label="Provider type"><Select options={options(['EXTERNAL','INTERNAL'])} /></Form.Item>
        <h3>First branch</h3>
      </>}
      <Form.Item name={['branch','name']} label="Branch name" rules={required}><Input maxLength={255} /></Form.Item>
      <Form.Item name={['branch','code']} label="Branch code" rules={code}><Input /></Form.Item>
      <Form.Item name={['branch','address']} label="Delivery base address" rules={required}><Input /></Form.Item>
      <Form.Item name={['branch','latitude']} label="Latitude" rules={required}><InputNumber min={-90} max={90} /></Form.Item>
      <Form.Item name={['branch','longitude']} label="Longitude" rules={required}><InputNumber min={-180} max={180} /></Form.Item>
      <Form.Item name={['branch','timezone']} label="Branch time zone" rules={required}><Input placeholder="Europe/Istanbul" /></Form.Item>
      <Form.Item name={['branch','maximumadvancedays']} label="Advance ordering window (days)" rules={required}>
        <InputNumber min={0} precision={0} max={2147483647} />
      </Form.Item>
      <Form.Item name={['branch','acceptancemode']} label="Order acceptance"><Select options={options(['AUTOMATIC','MANUAL'])} /></Form.Item>
      {write.isError && <Alert type="error" message={problem(write.error)} />}
    </Form>
  </Modal>;
}
