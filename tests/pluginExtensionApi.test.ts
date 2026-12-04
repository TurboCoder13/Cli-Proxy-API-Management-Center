import { expect, test } from 'bun:test';
import type { AxiosInstance } from 'axios';
import { apiClient } from '@/services/api/client';

test('plugin extensions preserve reverse-proxy mounts and fail clearly without a connection', async () => {
  apiClient.setConfig({ apiBase: '', managementKey: '' });
  await expect(apiClient.pluginExtension('GET', 'test-plugin', 'accounts')).rejects.toThrow(
    'not configured'
  );
  for (const mount of ['', '/proxy', '/nested/proxy']) {
    apiClient.setConfig({
      apiBase: 'https://proxy.example.test' + mount,
      managementKey: 'test-only-key',
    });
    const client = apiClient.captureConnection();
    const transport = (client as unknown as { instance: AxiosInstance }).instance;
    let requested = '';
    transport.defaults.adapter = async (config) => {
      requested = config.url ?? '';
      expect(config.headers.Authorization).toBe('Bearer test-only-key');
      return { data: { accounts: [] }, status: 200, statusText: 'OK', headers: {}, config };
    };
    await client.pluginExtension('GET', 'test-plugin', 'accounts');
    expect(requested).toBe(
      'https://proxy.example.test' + mount + '/v0/management/plugins/test-plugin/accounts'
    );
  }
});
